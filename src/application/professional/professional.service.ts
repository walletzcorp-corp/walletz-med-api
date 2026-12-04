import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  currentIdentity,
  currentTenantId,
} from '../../common/context/request-context';
import {
  canAccessUnit,
  unitScopeFor,
} from '../../common/security/authorization';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../common/errors/common.errors';
import {
  assertTransition,
  LINK_TRANSITIONS,
} from '../../common/state/state-machine';
import { OrganizationRules } from '../../entities/organization.entity';
import { CouncilRegistration } from '../../entities/council-registration';
import { CodeSequenceService } from '../shared/code-sequence.service';
import { UnitRules } from '../../entities/unit.entity';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { OrgContextService } from '../shared/org-context.service';
import { StatusHistoryService } from '../shared/status-history.service';
import { ChangeStatusDto } from '../../apresentation/dto/organization.dto';
import { buildMeta } from '../../apresentation/dto/pagination.dto';
import {
  CreateLinkDto,
  CreateProfessionalDto,
  ListProfessionalsQueryDto,
  SpecialtyDto,
  UpdateProfessionalDto,
  UpdateSpecialtyDto,
} from '../../apresentation/dto/professional.dto';

/** Profissionais (credencial de conselho), especialidades e vínculos com unidades (BR-ORG-009). */
@Injectable()
export class ProfessionalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly events: DomainEventsService,
    private readonly codes: CodeSequenceService,
  ) {}

  /** Lista profissionais do tenant com busca por nome/registro. */
  async list(query: ListProfessionalsQueryDto) {
    const where: Prisma.ProfessionalWhereInput = {
      tenantId: currentTenantId(),
    };
    if (query.status) {
      where.status = query.status as any;
    }
    if (query.unitId) {
      where.links = { some: { unitId: query.unitId } };
    }
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { councilNumber: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.professional.findMany({
        where,
        include: { specialties: { include: { specialty: true } } },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.professional.count({ where }),
    ]);
    return {
      data: rows.map((row) => this.toResponse(row)),
      meta: buildMeta(query.page, query.limit, total),
    };
  }

  /** Detalhe do profissional (404 para outro tenant). */
  async get(id: string) {
    return this.toResponse(await this.findInTenant(id));
  }

  /** Cadastra o profissional com sua credencial (conselho, número, UF) e especialidades. */
  async create(dto: CreateProfessionalDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const tenantId = org.tenantId;
    const specialtyIds = await this.validSpecialtyIds(dto.specialtyIds ?? []);
    const registration = CouncilRegistration.validate(
      dto.councilType,
      dto.councilUf,
      dto.councilNumber,
    );
    const data = {
      tenantId,
      name: OrganizationRules.requireText(dto.name, 'Nome'),
      councilType: registration.type,
      councilNumber: registration.number,
      councilUf: registration.uf,
      userId: await this.validUserId(dto.userId),
    };
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const professional = await tx.professional.create({ data });
        await this.setSpecialties(tx, tenantId, professional.id, specialtyIds);
        await this.audit.record(
          {
            action: 'PROFESSIONAL_CREATED',
            object: `Professional:${professional.id}`,
            changes: {
              councilType: data.councilType,
              councilNumber: data.councilNumber,
              councilUf: data.councilUf,
            },
          },
          tx,
        );
        return professional;
      });
      return this.get(created.id);
    } catch (error) {
      this.rethrowUnique(
        error,
        'Já existe profissional com este registro de conselho.',
      );
    }
  }

  /** Atualiza nome, especialidades ou status (inativação) com controle de versão. */
  async update(id: string, dto: UpdateProfessionalDto) {
    const current = await this.findInTenant(id);
    const specialtyIds = dto.specialtyIds
      ? await this.validSpecialtyIds(dto.specialtyIds)
      : null;
    const data: Prisma.ProfessionalUpdateManyMutationInput = {};
    if (dto.name !== undefined)
      data.name = OrganizationRules.requireText(dto.name, 'Nome');
    if (dto.status !== undefined) data.status = dto.status as any;
    await this.prisma.$transaction(async (tx) => {
      const result = await tx.professional.updateMany({
        where: { id, tenantId: current.tenantId, rowVersion: dto.rowVersion },
        data: { ...data, rowVersion: { increment: 1 } },
      });
      this.orgContext.assertUpdated(result.count);
      if (specialtyIds) {
        await this.setSpecialties(tx, current.tenantId, id, specialtyIds);
      }
      await this.audit.record(
        {
          action: 'PROFESSIONAL_UPDATED',
          object: `Professional:${id}`,
          changes: { ...data, specialtyIds },
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Lista os vínculos do profissional com o estado efetivo (vigência avaliada agora). */
  async listLinks(professionalId: string) {
    await this.findInTenant(professionalId);
    const scope = unitScopeFor(currentIdentity(), 'professional:read');
    const where: Prisma.ProfessionalLinkWhereInput = {
      tenantId: currentTenantId(),
      professionalId,
    };
    if (scope !== 'ALL') {
      where.unitId = { in: scope };
    }
    const links = await this.prisma.professionalLink.findMany({
      where,
      include: { unit: true },
      orderBy: { startsAt: 'desc' },
    });
    return links.map((link) => this.linkResponse(link));
  }

  /** Cria um vínculo (Pendente) entre profissional e unidade, com função e vigência. */
  async createLink(professionalId: string, dto: CreateLinkDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const professional = await this.findInTenant(professionalId);
    const unit = await this.orgContext.assertUnitInTenant(dto.unitId);
    if (!canAccessUnit(currentIdentity(), 'link:manage', unit.id)) {
      throw new NotFoundError('Unidade');
    }
    UnitRules.assertAllowsOperations(unit.status);
    const startsAt = new Date(dto.startsAt);
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (endsAt !== null && endsAt.getTime() <= startsAt.getTime()) {
      throw new ValidationError(
        'O fim da vigência deve ser posterior ao início.',
      );
    }
    if (professional.status !== 'ACTIVE') {
      throw new ConflictError(
        'Profissional inativo não pode receber vínculos.',
      );
    }
    const link = await this.prisma.$transaction(async (tx) => {
      const created = await tx.professionalLink.create({
        data: {
          tenantId: org.tenantId,
          professionalId,
          unitId: unit.id,
          function: dto.function.trim(),
          startsAt,
          endsAt,
        },
      });
      await this.history.record(
        {
          tenantId: org.tenantId,
          objectType: 'ProfessionalLink',
          objectId: created.id,
          from: null,
          to: 'PENDING',
          reason: 'Criação',
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'LINK_CREATED',
          object: `ProfessionalLink:${created.id}`,
          unitId: unit.id,
          changes: { professionalId, function: dto.function, startsAt, endsAt },
        },
        tx,
      );
      return created;
    });
    return this.linkResponse(link);
  }

  /** Muda o estado do vínculo (vigente, suspenso, encerrado). Ativar exige profissional e unidade em condição. */
  async changeLinkStatus(linkId: string, dto: ChangeStatusDto) {
    const link = await this.prisma.professionalLink.findFirst({
      where: { id: linkId, tenantId: currentTenantId() },
      include: { professional: true, unit: true },
    });
    if (
      !link ||
      !canAccessUnit(currentIdentity(), 'link:manage', link.unitId)
    ) {
      throw new NotFoundError('Vínculo');
    }
    assertTransition(LINK_TRANSITIONS, link.status, dto.to, 'vínculo');
    if (dto.to === 'ACTIVE') {
      this.assertCanActivateLink(link);
    }
    if (dto.to === 'SUSPENDED' || dto.to === 'ENDED') {
      OrganizationRules.assertReason(dto.reason);
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const result = await tx.professionalLink.update({
        where: { id: linkId },
        data: {
          status: dto.to as any,
          rowVersion: { increment: 1 },
          endsAt: this.endsAtFor(dto.to, link.endsAt),
        },
      });
      await this.history.record(
        {
          tenantId: link.tenantId,
          objectType: 'ProfessionalLink',
          objectId: linkId,
          from: link.status,
          to: dto.to,
          reason: dto.reason,
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'LINK_STATUS_CHANGED',
          object: `ProfessionalLink:${linkId}`,
          unitId: link.unitId,
          changes: { from: link.status, to: dto.to, reason: dto.reason },
        },
        tx,
      );
      await this.events.publish(
        'membership.changed',
        { linkId, to: dto.to },
        { unitId: link.unitId },
        tx,
      );
      return result;
    });
    return this.linkResponse(updated);
  }

  /** Vínculos vigentes que vencem nos próximos N dias (alerta de vigência). */
  async expiring(days: number) {
    const limit = new Date(Date.now() + days * 86_400_000);
    const scope = unitScopeFor(currentIdentity(), 'link:manage');
    const where: Prisma.ProfessionalLinkWhereInput = {
      tenantId: currentTenantId(),
      status: 'ACTIVE',
      endsAt: { gt: new Date(), lte: limit },
    };
    if (scope !== 'ALL') {
      where.unitId = { in: scope };
    }
    const links = await this.prisma.professionalLink.findMany({
      where,
      include: { professional: true, unit: true },
      orderBy: { endsAt: 'asc' },
    });
    return links.map((link) => ({
      ...this.linkResponse(link),
      professionalName: link.professional.name,
      unitName: link.unit.name,
    }));
  }

  /**
   * Indica se o profissional pode praticar atos dependentes na unidade em um instante:
   * profissional ativo, vínculo vigente e dentro da vigência (BR-ORG-009).
   */
  async eligibility(professionalId: string, unitId: string, at: Date) {
    const professional = await this.findInTenant(professionalId);
    await this.orgContext.assertUnitInTenant(unitId);
    if (professional.status !== 'ACTIVE') {
      return { eligible: false, reason: 'Profissional inativo.' };
    }
    const link = await this.prisma.professionalLink.findFirst({
      where: {
        tenantId: currentTenantId(),
        professionalId,
        unitId,
        status: 'ACTIVE',
        startsAt: { lte: at },
        OR: [{ endsAt: null }, { endsAt: { gt: at } }],
      },
    });
    if (!link) {
      return { eligible: false, reason: 'Sem vínculo vigente com a unidade.' };
    }
    return { eligible: true, reason: null, linkId: link.id };
  }

  /** Lista especialidades do tenant. */
  listSpecialties() {
    return this.prisma.specialty.findMany({
      where: { tenantId: currentTenantId() },
      orderBy: { name: 'asc' },
    });
  }

  /** Cria especialidade (código único no tenant). */
  async createSpecialty(dto: SpecialtyDto) {
    const org = await this.orgContext.currentOrganization();
    let code = '';
    try {
      return await this.prisma.$transaction(async (tx) => {
        code = await this.codes.next(tx, org.id, 'specialty');
        const created = await tx.specialty.create({
          data: { tenantId: currentTenantId(), code, name: dto.name.trim() },
        });
        await this.audit.record(
          {
            action: 'SPECIALTY_CREATED',
            object: `Specialty:${created.id}`,
            changes: { code, name: dto.name },
          },
          tx,
        );
        return created;
      });
    } catch (error) {
      this.rethrowUnique(error, 'Já existe especialidade com este código.');
    }
  }

  /** Atualiza nome ou situação (ativa/inativa) da especialidade. */
  async updateSpecialty(id: string, dto: UpdateSpecialtyDto) {
    const found = await this.prisma.specialty.findFirst({
      where: { id, tenantId: currentTenantId() },
    });
    if (!found) {
      throw new NotFoundError('Especialidade');
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.specialty.update({
        where: { id },
        data: { name: dto.name?.trim(), active: dto.active },
      });
      await this.audit.record(
        {
          action: 'SPECIALTY_UPDATED',
          object: `Specialty:${id}`,
          changes: dto,
        },
        tx,
      );
      return updated;
    });
  }

  /** Busca profissional do tenant com especialidades ou 404. */
  private async findInTenant(id: string) {
    const row = await this.prisma.professional.findFirst({
      where: { id, tenantId: currentTenantId() },
      include: { specialties: { include: { specialty: true } } },
    });
    if (!row) {
      throw new NotFoundError('Profissional');
    }
    return row;
  }

  /** Garante que todas as especialidades existem e pertencem ao tenant ativo. */
  private async validSpecialtyIds(ids: string[]): Promise<string[]> {
    const unique = [...new Set(ids)];
    const count = await this.prisma.specialty.count({
      where: { id: { in: unique }, tenantId: currentTenantId(), active: true },
    });
    if (count !== unique.length) {
      throw new ValidationError('Especialidade inválida ou inativa.');
    }
    return unique;
  }

  /** Garante que o usuário associado existe no tenant ativo. */
  private async validUserId(userId?: string): Promise<string | null> {
    if (!userId) {
      return null;
    }
    const user = await this.prisma.user.findFirst({
      where: { id: userId, tenantId: currentTenantId() },
    });
    if (!user) {
      throw new NotFoundError('Usuário');
    }
    return userId;
  }

  /** Substitui as especialidades do profissional. */
  private async setSpecialties(
    tx: Prisma.TransactionClient,
    tenantId: string,
    professionalId: string,
    ids: string[],
  ) {
    await tx.professionalSpecialty.deleteMany({
      where: { professionalId, tenantId },
    });
    for (const specialtyId of ids) {
      await tx.professionalSpecialty.create({
        data: { tenantId, professionalId, specialtyId },
      });
    }
  }

  /** Ativação do vínculo exige profissional ativo e unidade que aceite operações. */
  private assertCanActivateLink(link: {
    professional: { status: string };
    unit: { status: string };
  }): void {
    if (link.professional.status !== 'ACTIVE') {
      throw new ConflictError(
        'Profissional inativo não pode ter vínculo vigente.',
      );
    }
    if (link.unit.status !== 'ATIVA') {
      throw new ConflictError(
        'A unidade precisa estar Ativa para um vínculo vigente.',
      );
    }
  }

  /** Ao encerrar o vínculo, fixa o fim da vigência no momento atual se estiver em aberto. */
  private endsAtFor(to: string, current: Date | null): Date | null {
    if (
      to === 'ENDED' &&
      (current === null || current.getTime() > Date.now())
    ) {
      return new Date();
    }
    return current;
  }

  /** Resposta do vínculo com o estado efetivo (vigente vencido aparece como Expirado). */
  linkResponse(link: any) {
    let effectiveStatus = link.status;
    if (
      link.status === 'ACTIVE' &&
      link.endsAt &&
      link.endsAt.getTime() <= Date.now()
    ) {
      effectiveStatus = 'EXPIRED';
    }
    return {
      id: link.id,
      professionalId: link.professionalId,
      unitId: link.unitId,
      function: link.function,
      startsAt: link.startsAt,
      endsAt: link.endsAt,
      status: link.status,
      effectiveStatus,
      rowVersion: link.rowVersion,
    };
  }

  /** Resposta do profissional. */
  private toResponse(row: any) {
    return {
      id: row.id,
      userId: row.userId,
      name: row.name,
      councilType: row.councilType,
      councilNumber: row.councilNumber,
      councilUf: row.councilUf,
      status: row.status,
      rowVersion: row.rowVersion,
      specialties: row.specialties.map((s: any) => ({
        id: s.specialty.id,
        code: s.specialty.code,
        name: s.specialty.name,
      })),
    };
  }

  /** Converte violação de unicidade em 409. */
  private rethrowUnique(error: unknown, message: string): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError(message);
    }
    throw error;
  }
}
