import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  currentIdentity,
  currentTenantId,
} from '../../common/context/request-context';
import { unitScopeFor } from '../../common/security/authorization';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/common.errors';
import { sha256 } from '../../common/security/crypto';
import {
  assertTransition,
  USER_TRANSITIONS,
} from '../../common/state/state-machine';
import { OrganizationRules } from '../../entities/organization.entity';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { OrgContextService } from '../shared/org-context.service';
import { StatusHistoryService } from '../shared/status-history.service';
import { ChangeStatusDto } from '../../apresentation/dto/organization.dto';
import { buildMeta } from '../../apresentation/dto/pagination.dto';
import {
  AddMembershipDto,
  InviteUserDto,
  ListUsersQueryDto,
  UpdateMembershipDto,
} from '../../apresentation/dto/user.dto';

const INVITE_TTL_DAYS = 7;

/** Usuários, convites, status e vínculos de acesso (papel + unidade + vigência). */
@Injectable()
export class UserService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly events: DomainEventsService,
  ) {}

  /** Lista usuários do tenant (atores restritos a unidades só veem usuários dessas unidades). */
  async list(query: ListUsersQueryDto) {
    const scope = unitScopeFor(currentIdentity(), 'user:read');
    const where: Prisma.UserWhereInput = { tenantId: currentTenantId() };
    if (scope !== 'ALL') {
      where.memberships = { some: { unitId: { in: scope } } };
    }
    if (query.status) {
      where.status = query.status as any;
    }
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { email: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: { memberships: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return {
      data: rows.map((row) => this.toResponse(row)),
      meta: buildMeta(query.page, query.limit, total),
    };
  }

  /** Detalhe de um usuário do tenant; outro tenant responde 404. */
  async get(id: string) {
    const row = await this.findInTenant(id);
    return this.toResponse(row);
  }

  /**
   * Convida um usuário: cria o usuário (Convidado), o vínculo de acesso e o convite.
   * O token é devolvido uma única vez (não há provedor de e-mail configurado).
   */
  async invite(dto: InviteUserDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const email = OrganizationRules.validateEmail(dto.email);
    const membership = this.validateMembershipInput(dto);
    if (membership.unitId) {
      await this.orgContext.assertUnitInTenant(membership.unitId);
    }
    const tenantId = org.tenantId;
    const userId = randomUUID();
    const token = this.newToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000);
    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.create({
          data: {
            id: userId,
            tenantId,
            email,
            name: dto.name.trim(),
            status: 'INVITED',
          },
        });
        await tx.membership.create({
          data: { tenantId, userId, ...membership },
        });
        await tx.invite.create({
          data: {
            tenantId,
            userId,
            tokenHash: sha256(token),
            expiresAt,
            invitedBy: currentIdentity().userId,
          },
        });
        await this.history.record(
          {
            tenantId,
            objectType: 'User',
            objectId: userId,
            from: null,
            to: 'INVITED',
            reason: 'Convite enviado',
          },
          tx,
        );
        await this.audit.record(
          {
            action: 'USER_INVITED',
            object: `User:${userId}`,
            unitId: membership.unitId,
            changes: { role: dto.role, unitId: membership.unitId },
          },
          tx,
        );
        await this.events.publish(
          'membership.changed',
          { userId, role: dto.role, unitId: membership.unitId },
          { unitId: membership.unitId ?? undefined },
          tx,
        );
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
    return { userId, status: 'INVITED', invite: { email, token, expiresAt } };
  }

  /** Reenvia o convite: revoga os pendentes e gera um novo token. Só para usuário Convidado. */
  async resendInvite(id: string) {
    const user = await this.findInTenant(id);
    if (user.status !== 'INVITED') {
      throw new ConflictError(
        'Só é possível reenviar convite a usuário com status Convidado.',
      );
    }
    const token = this.newToken();
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000);
    await this.prisma.$transaction(async (tx) => {
      await tx.invite.updateMany({
        where: { userId: id, tenantId: user.tenantId, status: 'PENDING' },
        data: { status: 'REVOKED' },
      });
      await tx.invite.create({
        data: {
          tenantId: user.tenantId,
          userId: id,
          tokenHash: sha256(token),
          expiresAt,
          invitedBy: currentIdentity().userId,
        },
      });
      await this.audit.record(
        { action: 'INVITE_RESENT', object: `User:${id}` },
        tx,
      );
    });
    return { userId: id, invite: { email: user.email, token, expiresAt } };
  }

  /**
   * Bloqueia, reativa ou encerra um usuário (ação crítica). Exige motivo para bloquear/encerrar,
   * impede se auto-bloquear e preserva ao menos um administrador ativo.
   */
  async changeStatus(id: string, dto: ChangeStatusDto) {
    const user = await this.findInTenant(id);
    assertTransition(USER_TRANSITIONS, user.status, dto.to, 'usuário');
    if (user.status === 'INVITED' && dto.to === 'ACTIVE') {
      throw new ValidationError(
        'Usuário convidado só é ativado quando aceita o convite.',
      );
    }
    if (dto.to === 'BLOCKED' || dto.to === 'CLOSED') {
      OrganizationRules.assertReason(dto.reason);
      await this.assertNotSelf(id);
      await this.assertNotLastAdmin(id);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id },
        data: { status: dto.to as any, rowVersion: { increment: 1 } },
      });
      if (dto.to === 'CLOSED') {
        await tx.membership.updateMany({
          where: {
            userId: id,
            tenantId: user.tenantId,
            status: { not: 'ENDED' },
          },
          data: { status: 'ENDED', endsAt: new Date() },
        });
        await tx.invite.updateMany({
          where: { userId: id, tenantId: user.tenantId, status: 'PENDING' },
          data: { status: 'REVOKED' },
        });
      }
      await this.history.record(
        {
          tenantId: user.tenantId,
          objectType: 'User',
          objectId: id,
          from: user.status,
          to: dto.to,
          reason: dto.reason,
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'USER_STATUS_CHANGED',
          object: `User:${id}`,
          changes: { from: user.status, to: dto.to, reason: dto.reason },
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Histórico de estados do usuário. */
  async getHistory(id: string) {
    await this.findInTenant(id);
    return this.history.list(currentTenantId(), 'User', id);
  }

  /** Adiciona um vínculo (papel + unidade + vigência) a um usuário existente (ação crítica). */
  async addMembership(userId: string, dto: AddMembershipDto) {
    const user = await this.findInTenant(userId);
    const data = this.validateMembershipInput(dto);
    if (data.unitId) {
      await this.orgContext.assertUnitInTenant(data.unitId);
    }
    try {
      await this.prisma.$transaction(async (tx) => {
        const created = await tx.membership.create({
          data: { tenantId: user.tenantId, userId, ...data },
        });
        await this.audit.record(
          {
            action: 'MEMBERSHIP_ADDED',
            object: `Membership:${created.id}`,
            unitId: data.unitId,
            changes: {
              userId,
              role: dto.role,
              unitId: data.unitId,
              endsAt: data.endsAt,
            },
          },
          tx,
        );
        await this.events.publish(
          'membership.changed',
          { userId, role: dto.role },
          { unitId: data.unitId ?? undefined },
          tx,
        );
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
    return this.get(userId);
  }

  /**
   * Promove o usuário a administrador da organização (ação crítica, com motivo obrigatório).
   * Cria o vínculo ORG_ADMIN de escopo total; os vínculos anteriores permanecem.
   */
  async promoteToAdmin(userId: string, reason: string) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const motive = OrganizationRules.assertReason(reason);
    const user = await this.findInTenant(userId);
    if (user.status !== 'ACTIVE' && user.status !== 'INVITED') {
      throw new ConflictError(
        'Somente usuários ativos ou convidados podem ser promovidos.',
      );
    }
    const now = new Date();
    const alreadyAdmin = user.memberships.some(
      (m: any) =>
        m.role === 'ORG_ADMIN' &&
        m.unitId === null &&
        m.status === 'ACTIVE' &&
        (m.endsAt === null || m.endsAt > now),
    );
    if (alreadyAdmin) {
      throw new ConflictError('O usuário já é administrador da organização.');
    }
    await this.prisma.$transaction(async (tx) => {
      const created = await tx.membership.create({
        data: { tenantId: user.tenantId, userId, role: 'ORG_ADMIN' },
      });
      await this.audit.record(
        {
          action: 'USER_PROMOTED_TO_ADMIN',
          object: `Membership:${created.id}`,
          changes: { userId, role: 'ORG_ADMIN', reason: motive },
        },
        tx,
      );
      await this.events.publish(
        'membership.changed',
        { userId, role: 'ORG_ADMIN' },
        {},
        tx,
      );
    });
    return this.get(userId);
  }

  /** Suspende, reativa, encerra ou altera a vigência de um vínculo (ação crítica). */
  async updateMembership(membershipId: string, dto: UpdateMembershipDto) {
    const membership = await this.prisma.membership.findFirst({
      where: { id: membershipId, tenantId: currentTenantId() },
    });
    if (!membership) {
      throw new NotFoundError('Vínculo');
    }
    if (membership.status === 'ENDED') {
      throw new ConflictError('Vínculo encerrado não pode ser alterado.');
    }
    const data: Prisma.MembershipUpdateInput = {};
    if (dto.status) {
      data.status = dto.status as any;
      if (dto.status === 'ENDED') {
        data.endsAt = new Date();
      }
    }
    if (dto.endsAt && !data.endsAt) {
      data.endsAt = new Date(dto.endsAt);
    }
    if (
      membership.role === 'ORG_ADMIN' &&
      (dto.status === 'ENDED' || dto.status === 'SUSPENDED')
    ) {
      await this.assertNotLastAdmin(membership.userId);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.membership.update({ where: { id: membershipId }, data });
      await this.audit.record(
        {
          action: 'MEMBERSHIP_UPDATED',
          object: `Membership:${membershipId}`,
          unitId: membership.unitId,
          changes: dto,
        },
        tx,
      );
      await this.events.publish(
        'membership.changed',
        { membershipId, status: dto.status },
        { unitId: membership.unitId ?? undefined },
        tx,
      );
    });
    return this.get(membership.userId);
  }

  /** Busca um usuário do tenant ativo ou lança 404. */
  private async findInTenant(id: string) {
    const row = await this.prisma.user.findFirst({
      where: { id, tenantId: currentTenantId() },
      include: { memberships: true },
    });
    if (!row) {
      throw new NotFoundError('Usuário');
    }
    return row;
  }

  /** Valida papel, unidade e vigência de um vínculo e devolve os dados para persistir. */
  private validateMembershipInput(dto: {
    role: string;
    unitId?: string;
    startsAt?: string;
    endsAt?: string;
  }) {
    if (dto.role === 'UNIT_MANAGER' && !dto.unitId) {
      throw new ValidationError('Gestor de unidade exige uma unidade.');
    }
    const startsAt = new Date(dto.startsAt ?? Date.now());
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (endsAt !== null && endsAt.getTime() <= startsAt.getTime()) {
      throw new ValidationError(
        'O fim da vigência deve ser posterior ao início.',
      );
    }
    return {
      role: dto.role as any,
      unitId: dto.unitId ?? null,
      startsAt,
      endsAt,
    };
  }

  /** Impede que o ator aja sobre si mesmo em bloqueio/encerramento. */
  private async assertNotSelf(id: string): Promise<void> {
    if (currentIdentity().userId === id) {
      throw new ConflictError(
        'Você não pode bloquear ou encerrar o próprio usuário.',
      );
    }
  }

  /** Garante que a organização mantenha pelo menos um administrador ativo e vigente. */
  private async assertNotLastAdmin(userId: string): Promise<void> {
    const now = new Date();
    const others = await this.prisma.membership.count({
      where: {
        tenantId: currentTenantId(),
        role: 'ORG_ADMIN',
        status: 'ACTIVE',
        userId: { not: userId },
        user: { status: 'ACTIVE' },
        startsAt: { lte: now },
        OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      },
    });
    const isAdmin = await this.prisma.membership.count({
      where: {
        tenantId: currentTenantId(),
        userId,
        role: 'ORG_ADMIN',
        status: 'ACTIVE',
      },
    });
    if (isAdmin > 0 && others === 0) {
      throw new ConflictError(
        'A organização precisa manter ao menos um administrador ativo.',
      );
    }
  }

  /** Token de convite imprevisível (256 bits). */
  private newToken(): string {
    return randomBytes(32).toString('base64url');
  }

  /** Resposta da API: nunca expõe hash de senha nem segredo MFA; mascara e-mail para suporte. */
  private toResponse(row: any) {
    const identity = currentIdentity();
    return {
      id: row.id,
      name: row.name,
      email: identity.supportAccessId ? this.maskEmail(row.email) : row.email,
      status: row.status,
      phone: row.phone ?? null,
      mfaEnabled: row.mfaEnabled,
      rowVersion: row.rowVersion,
      createdAt: row.createdAt,
      memberships: row.memberships.map((m: any) => ({
        id: m.id,
        role: m.role,
        unitId: m.unitId,
        startsAt: m.startsAt,
        endsAt: m.endsAt,
        status: m.status,
      })),
    };
  }

  /** Mascara o e-mail (a***@dominio) em sessões de suporte. */
  private maskEmail(email: string): string {
    const [local, domain] = email.split('@');
    return `${local.slice(0, 1)}***@${domain}`;
  }

  /** Converte violação de unicidade de e-mail em 409 sem revelar o cadastro existente. */
  private rethrowUnique(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError('E-mail não disponível para convite.');
    }
    throw error;
  }
}
