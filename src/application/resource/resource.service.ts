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
  RESOURCE_TRANSITIONS,
} from '../../common/state/state-machine';
import { OrganizationRules } from '../../entities/organization.entity';
import { UnitRules } from '../../entities/unit.entity';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { OrgContextService } from '../shared/org-context.service';
import { StatusHistoryService } from '../shared/status-history.service';
import { CodeSequenceService } from '../shared/code-sequence.service';
import { ChangeStatusDto } from '../../apresentation/dto/organization.dto';
import { buildMeta } from '../../apresentation/dto/pagination.dto';
import {
  CreateResourceDto,
  ListResourcesQueryDto,
  UpdateResourceDto,
} from '../../apresentation/dto/resource.dto';

/** Salas, poltronas, equipamentos e recursos agendáveis de uma unidade (BR-ORG-014). */
@Injectable()
export class ResourceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly events: DomainEventsService,
    private readonly codes: CodeSequenceService,
  ) {}

  /** Lista recursos das unidades visíveis ao ator, com filtros e paginação. */
  async list(query: ListResourcesQueryDto) {
    const scope = unitScopeFor(currentIdentity(), 'resource:read');
    const where: Prisma.ResourceWhereInput = { tenantId: currentTenantId() };
    if (scope !== 'ALL') {
      where.unitId = { in: scope };
    }
    if (query.unitId) {
      const allowed = scope === 'ALL' || scope.includes(query.unitId);
      delete where.unitId;
      // Recursos da unidade: os principais e os compartilhados com ela.
      where.AND = [
        {
          OR: [
            { unitId: query.unitId },
            { sharedWith: { some: { unitId: query.unitId } } },
          ],
        },
        { unitId: allowed ? undefined : { in: [] } },
      ];
    }
    if (query.type) where.type = query.type as any;
    if (query.status) where.status = query.status as any;
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { code: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.resource.findMany({
        where,
        include: { unit: true, sharedWith: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.resource.count({ where }),
    ]);
    return {
      data: rows.map((row) => this.toResponse(row)),
      meta: buildMeta(query.page, query.limit, total),
    };
  }

  /** Detalhe do recurso (404 fora do tenant ou do escopo). */
  async get(id: string) {
    return this.toResponse(await this.findScoped(id, 'resource:read'));
  }

  /** Cria recurso em Rascunho na unidade; o código (REC-0001...) é gerado pelo sistema. */
  async create(dto: CreateResourceDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const unit = await this.orgContext.assertUnitInTenant(dto.unitId);
    if (!canAccessUnit(currentIdentity(), 'resource:write', unit.id)) {
      throw new NotFoundError('Unidade');
    }
    UnitRules.assertAllowsOperations(unit.status);
    const validity = this.validity(dto.validFrom, dto.validTo);
    let code = '';
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        code = await this.codes.next(tx, org.id, 'resource');
        const resource = await tx.resource.create({
          data: {
            tenantId: org.tenantId,
            unitId: unit.id,
            code,
            type: dto.type as any,
            name: OrganizationRules.requireText(dto.name, 'Nome'),
            location: dto.location?.trim() || null,
            capacity: dto.capacity,
            constraints: dto.constraints?.trim() || null,
            ...validity,
          },
        });
        await this.history.record(
          {
            tenantId: org.tenantId,
            objectType: 'Resource',
            objectId: resource.id,
            from: null,
            to: 'DRAFT',
            reason: 'Criação',
          },
          tx,
        );
        await this.audit.record(
          {
            action: 'RESOURCE_CREATED',
            object: `Resource:${resource.id}`,
            unitId: unit.id,
            changes: { code, type: dto.type, name: dto.name },
          },
          tx,
        );
        return resource;
      });
      return this.get(created.id);
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  /** Atualiza o recurso com controle de versão; o código gerado pelo sistema não muda. */
  async update(id: string, dto: UpdateResourceDto) {
    const current = await this.findScoped(id, 'resource:write');
    if (current.status === 'INACTIVE') {
      throw new ConflictError('Recurso inativo não pode ser alterado.');
    }
    const data: Record<string, unknown> = {};
    if (dto.name !== undefined)
      data.name = OrganizationRules.requireText(dto.name, 'Nome');
    if (dto.location !== undefined) data.location = dto.location.trim();
    if (dto.capacity !== undefined) data.capacity = dto.capacity;
    if (dto.constraints !== undefined)
      data.constraints = dto.constraints.trim();
    const from = dto.validFrom ?? current.validFrom?.toISOString();
    const to = dto.validTo ?? current.validTo?.toISOString();
    Object.assign(data, this.validity(from, to));
    try {
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.resource.updateMany({
          where: { id, tenantId: current.tenantId, rowVersion: dto.rowVersion },
          data: { ...data, rowVersion: { increment: 1 } },
        });
        this.orgContext.assertUpdated(result.count);
        await this.audit.record(
          {
            action: 'RESOURCE_UPDATED',
            object: `Resource:${id}`,
            unitId: current.unitId,
            changes: data,
          },
          tx,
        );
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
    return this.get(id);
  }

  /** Ativa, bloqueia, libera ou inativa o recurso; bloqueio/inativação exigem motivo. */
  async changeStatus(id: string, dto: ChangeStatusDto) {
    const current = await this.findScoped(id, 'resource:write');
    assertTransition(RESOURCE_TRANSITIONS, current.status, dto.to, 'recurso');
    if (dto.to === 'BLOCKED' || dto.to === 'INACTIVE') {
      OrganizationRules.assertReason(dto.reason);
    }
    if (dto.to === 'ACTIVE') {
      UnitRules.assertAllowsOperations(current.unit.status);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.resource.update({
        where: { id },
        data: { status: dto.to as any, rowVersion: { increment: 1 } },
      });
      await this.history.record(
        {
          tenantId: current.tenantId,
          objectType: 'Resource',
          objectId: id,
          from: current.status,
          to: dto.to,
          reason: dto.reason,
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'RESOURCE_STATUS_CHANGED',
          object: `Resource:${id}`,
          unitId: current.unitId,
          changes: { from: current.status, to: dto.to, reason: dto.reason },
        },
        tx,
      );
      await this.events.publish(
        'resource.status_changed',
        { resourceId: id, from: current.status, to: dto.to },
        { unitId: current.unitId },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Define as outras unidades da MESMA organização que também usam o recurso (compartilhado).
   * A unidade principal continua sendo a dona; a lista substitui a anterior.
   */
  async setSharedUnits(id: string, unitIds: string[]) {
    const current = await this.findScoped(id, 'resource:write');
    const wanted = Array.from(new Set(unitIds)).filter(
      (unitId) => unitId !== current.unitId,
    );
    const found = await this.prisma.unit.findMany({
      where: { id: { in: wanted }, tenantId: current.tenantId },
    });
    if (found.length !== wanted.length) {
      throw new NotFoundError('Unidade');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.resourceUnitShare.deleteMany({
        where: { resourceId: id, tenantId: current.tenantId },
      });
      for (const unitId of wanted) {
        await tx.resourceUnitShare.create({
          data: { tenantId: current.tenantId, resourceId: id, unitId },
        });
      }
      await this.audit.record(
        {
          action: 'RESOURCE_SHARING_CHANGED',
          object: `Resource:${id}`,
          unitId: current.unitId,
          changes: { sharedUnitIds: wanted },
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Histórico de estados do recurso. */
  async getHistory(id: string) {
    await this.findScoped(id, 'resource:read');
    return this.history.list(currentTenantId(), 'Resource', id);
  }

  /** Carrega o recurso exigindo mesmo tenant e escopo de unidade; senão 404. */
  private async findScoped(
    id: string,
    permission: 'resource:read' | 'resource:write',
  ) {
    const row = await this.prisma.resource.findFirst({
      where: { id, tenantId: currentTenantId() },
      include: { unit: true, sharedWith: true },
    });
    if (!row || !canAccessUnit(currentIdentity(), permission, row.unitId)) {
      throw new NotFoundError('Recurso');
    }
    return row;
  }

  /** Valida a vigência (início antes do fim). */
  private validity(from?: string, to?: string) {
    const validFrom = from ? new Date(from) : null;
    const validTo = to ? new Date(to) : null;
    if (validFrom && validTo && validTo.getTime() <= validFrom.getTime()) {
      throw new ValidationError(
        'O fim da vigência deve ser posterior ao início.',
      );
    }
    return { validFrom, validTo };
  }

  /** Resposta com indicação de "agendável": ativo, na vigência e em unidade Ativa. */
  private toResponse(row: any) {
    const now = Date.now();
    const started = !row.validFrom || row.validFrom.getTime() <= now;
    const notEnded = !row.validTo || row.validTo.getTime() > now;
    return {
      id: row.id,
      unitId: row.unitId,
      unitName: row.unit?.name,
      code: row.code,
      type: row.type,
      name: row.name,
      location: row.location,
      capacity: row.capacity,
      constraints: row.constraints,
      status: row.status,
      validFrom: row.validFrom,
      validTo: row.validTo,
      rowVersion: row.rowVersion,
      sharedUnitIds: (row.sharedWith ?? []).map((share: any) => share.unitId),
      schedulable:
        row.status === 'ACTIVE' &&
        started &&
        notEnded &&
        row.unit?.status === 'ATIVA',
    };
  }

  /** Converte violação de unicidade (código por unidade) em 409. */
  private rethrowUnique(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError('Já existe recurso com este código na unidade.');
    }
    throw error;
  }
}
