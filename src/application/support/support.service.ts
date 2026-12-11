import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import {
  currentIdentity,
  currentTenantId,
} from '../../common/context/request-context';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/common.errors';
import { OrganizationRules } from '../../entities/organization.entity';
import { AuditService } from '../shared/audit.service';
import { TokenPayload } from '../auth/identity.loader';
import { RequestSupportDto } from '../../apresentation/dto/support.dto';

const MAX_WINDOW_HOURS = 8;

/**
 * Acesso temporário de suporte (BR-ORG-018): solicitado pela plataforma, aprovado pela
 * organização, com janela e revogação automática ao fim da vigência. Por padrão é somente
 * leitura; a alteração de cadastros (accessMode WRITE) precisa constar na aprovação da organização.
 */
@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly jwt: JwtService,
  ) {}

  /** Plataforma solicita acesso a um tenant com motivo e janela (máx. 8h). */
  async request(dto: RequestSupportDto) {
    const reason = OrganizationRules.requireText(dto.reason, 'Motivo');
    const startsAt = new Date(dto.startsAt ?? Date.now());
    const endsAt = new Date(dto.endsAt);
    const hours = (endsAt.getTime() - startsAt.getTime()) / 3_600_000;
    if (hours <= 0 || hours > MAX_WINDOW_HOURS) {
      throw new ValidationError(
        `A janela de suporte deve ter entre 1 minuto e ${MAX_WINDOW_HOURS} horas.`,
      );
    }
    const target = await this.prisma.organization.findUnique({
      where: { tenantId: dto.tenantId },
    });
    if (!target) {
      throw new NotFoundError('Tenant');
    }
    const identity = currentIdentity();
    const access = await this.prisma.supportAccess.create({
      data: {
        tenantId: dto.tenantId,
        supportUserId: identity.userId,
        reason,
        startsAt,
        endsAt,
        accessMode: dto.accessMode ?? 'READ',
        requestedBy: identity.userId,
      },
    });
    await this.audit.record({
      tenantId: dto.tenantId,
      action: 'SUPPORT_ACCESS_REQUESTED',
      object: `SupportAccess:${access.id}`,
      changes: { reason, startsAt, endsAt, accessMode: access.accessMode },
    });
    return access;
  }

  /** Solicitações de suporte que o próprio solicitante (plataforma) fez. */
  mine() {
    return this.prisma.supportAccess.findMany({
      where: { requestedBy: currentIdentity().userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Solicitações de suporte direcionadas à organização do tenant ativo. */
  listForTenant() {
    return this.prisma.supportAccess.findMany({
      where: { tenantId: currentTenantId() },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** A organização aprova a solicitação pendente. */
  async approve(id: string) {
    const access = await this.findForTenant(id);
    if (access.status !== 'REQUESTED') {
      throw new ConflictError(
        'Somente solicitações pendentes podem ser aprovadas.',
      );
    }
    if (access.endsAt.getTime() <= Date.now()) {
      throw new ConflictError('A janela solicitada já terminou.');
    }
    return this.update(
      access.id,
      { status: 'APPROVED', approvedBy: currentIdentity().userId },
      'SUPPORT_ACCESS_APPROVED',
    );
  }

  /** A organização recusa a solicitação pendente. */
  async reject(id: string) {
    const access = await this.findForTenant(id);
    if (access.status !== 'REQUESTED') {
      throw new ConflictError(
        'Somente solicitações pendentes podem ser recusadas.',
      );
    }
    return this.update(
      access.id,
      { status: 'REJECTED' },
      'SUPPORT_ACCESS_REJECTED',
    );
  }

  /** A organização revoga o acesso a qualquer momento; sessões deixam de valer na próxima requisição. */
  async revoke(id: string) {
    const access = await this.findForTenant(id);
    if (access.status === 'REVOKED' || access.status === 'REJECTED') {
      throw new ConflictError('Este acesso já está encerrado.');
    }
    return this.update(
      access.id,
      { status: 'REVOKED', revokedAt: new Date() },
      'SUPPORT_ACCESS_REVOKED',
    );
  }

  /**
   * Plataforma abre uma sessão assistida: token curto, válido só até o fim da janela,
   * cuja identidade é recalculada a cada requisição (revogação vale na hora).
   */
  async openSession(id: string) {
    const identity = currentIdentity();
    const now = new Date();
    const access = await this.prisma.supportAccess.findFirst({
      where: {
        id,
        supportUserId: identity.userId,
        status: 'APPROVED',
        revokedAt: null,
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
    });
    if (!access) {
      throw new NotFoundError('Acesso de suporte aprovado e vigente');
    }
    const seconds = Math.max(
      1,
      Math.floor((access.endsAt.getTime() - now.getTime()) / 1000),
    );
    const payload: TokenPayload = {
      sub: identity.userId,
      tid: identity.tenantId,
      sid: access.id,
    };
    const accessToken = await this.jwt.signAsync(payload, {
      expiresIn: seconds,
    });
    await this.audit.record({
      tenantId: access.tenantId,
      actorType: 'SUPPORT',
      action: 'SUPPORT_SESSION_OPENED',
      object: `SupportAccess:${access.id}`,
      changes: { reason: access.reason, accessMode: access.accessMode },
    });
    return {
      accessToken,
      expiresAt: access.endsAt,
      tenantId: access.tenantId,
      accessMode: access.accessMode,
    };
  }

  /** Busca a solicitação no tenant ativo ou 404. */
  private async findForTenant(id: string) {
    const access = await this.prisma.supportAccess.findFirst({
      where: { id, tenantId: currentTenantId() },
    });
    if (!access) {
      throw new NotFoundError('Solicitação de suporte');
    }
    return access;
  }

  /** Atualiza a solicitação e audita. */
  private async update(
    id: string,
    data: Record<string, unknown>,
    action: string,
  ) {
    const updated = await this.prisma.supportAccess.update({
      where: { id },
      data,
    });
    await this.audit.record({ action, object: `SupportAccess:${id}` });
    return updated;
  }
}
