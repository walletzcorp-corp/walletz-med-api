import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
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
  ForbiddenError,
  InvalidTransitionError,
  NotFoundError,
} from '../../common/errors/common.errors';
import {
  assertTransition,
  UNIT_TRANSITIONS,
} from '../../common/state/state-machine';
import { OrganizationRules } from '../../entities/organization.entity';
import { UnitRules } from '../../entities/unit.entity';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { IdempotencyService } from '../shared/idempotency.service';
import { OrgContextService } from '../shared/org-context.service';
import { StatusHistoryService } from '../shared/status-history.service';
import { CodeSequenceService } from '../shared/code-sequence.service';
import { Phone } from '../../entities/phone';
import { ChangeStatusDto } from '../../apresentation/dto/organization.dto';
import { buildMeta } from '../../apresentation/dto/pagination.dto';
import {
  CreateUnitDto,
  ListUnitsQueryDto,
  UpdateUnitDto,
} from '../../apresentation/dto/unit.dto';

/** Casos de uso de unidades. Toda consulta filtra por tenant E pelo escopo de unidades do ator. */
@Injectable()
export class UnitService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly events: DomainEventsService,
    private readonly idempotency: IdempotencyService,
    private readonly codes: CodeSequenceService,
  ) {}

  /** Lista unidades visíveis ao ator, com busca por nome/código/município e filtro de status. */
  async list(query: ListUnitsQueryDto) {
    const org = await this.orgContext.currentOrganization();
    const scope = unitScopeFor(currentIdentity(), 'unit:read');
    const where: Prisma.UnitWhereInput = { tenantId: currentTenantId() };
    if (scope !== 'ALL') {
      where.id = { in: scope };
    }
    if (query.status) {
      where.status = query.status as any;
    }
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { unitCode: { contains: query.q, mode: 'insensitive' } },
        { municipality: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.unit.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.unit.count({ where }),
    ]);
    return {
      data: rows.map((row) =>
        this.toResponse(row, org.regionalConfig.timezone),
      ),
      meta: buildMeta(query.page, query.limit, total),
    };
  }

  /** Busca uma unidade; outro tenant ou fora do escopo responde 404 (sem revelar existência). */
  async get(id: string) {
    const org = await this.orgContext.currentOrganization();
    const row = await this.findScoped(id, 'unit:read');
    return this.toResponse(row, org.regionalConfig.timezone);
  }

  /** Cria unidade em Rascunho. Exige organização Ativa e escopo de organização inteira. */
  create(dto: CreateUnitDto, idempotencyKey?: string) {
    return this.idempotency.run(
      currentTenantId(),
      idempotencyKey,
      'POST /units',
      () => this.createUnit(dto),
    );
  }

  /** Atualiza dados da unidade com controle de versão; o código é gerado pelo sistema e não muda. */
  async update(id: string, dto: UpdateUnitDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertEditable(org.status);
    const current = await this.findScoped(id, 'unit:write');
    UnitRules.assertAllowsOperations(current.status);
    const data = this.buildUpdateData(dto);
    try {
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.unit.updateMany({
          where: {
            id,
            tenantId: current.tenantId,
            row_version: dto.rowVersion,
          },
          data: {
            ...data,
            row_version: { increment: 1 },
            updatedAt: new Date(),
          },
        });
        this.orgContext.assertUpdated(result.count);
        await this.audit.record(
          {
            action: 'UNIT_UPDATED',
            object: `Unit:${id}`,
            unitId: id,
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

  /**
   * Ativa, bloqueia ou inativa a unidade. A ativação lista todas as pendências do
   * checklist e não ativa parcialmente. Bloqueio e inativação exigem motivo.
   */
  async changeStatus(id: string, dto: ChangeStatusDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const current = await this.findScoped(id, 'unit:status');
    assertTransition(UNIT_TRANSITIONS, current.status, dto.to, 'unidade');
    if (dto.to === 'BLOQUEADA' || dto.to === 'INATIVA') {
      OrganizationRules.assertReason(dto.reason);
    }
    if (dto.to === 'ATIVA') {
      this.assertChecklist(current);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.unit.update({
        where: { id },
        data: {
          status: dto.to as any,
          row_version: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      await this.history.record(
        {
          tenantId: current.tenantId,
          objectType: 'Unit',
          objectId: id,
          from: current.status,
          to: dto.to,
          reason: dto.reason,
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'UNIT_STATUS_CHANGED',
          object: `Unit:${id}`,
          unitId: id,
          changes: { from: current.status, to: dto.to, reason: dto.reason },
        },
        tx,
      );
      await this.events.publish(
        this.eventFor(dto.to),
        { unitId: id, from: current.status, to: dto.to },
        { unitId: id },
        tx,
      );
    });
    return this.get(id);
  }

  /** Histórico de estados da unidade (respeita tenant e escopo). */
  async getHistory(id: string) {
    await this.findScoped(id, 'unit:read');
    return this.history.list(currentTenantId(), 'Unit', id);
  }

  /** Cria a unidade após validar e normalizar os campos. */
  private async createUnit(dto: CreateUnitDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    if (!canAccessUnit(currentIdentity(), 'unit:write', null)) {
      throw new ForbiddenError(
        'Criar unidades exige escopo de toda a organização.',
      );
    }
    const id = randomUUID();
    const fields = {
      name: OrganizationRules.requireText(dto.name, 'Nome'),
      address: dto.address?.trim() || null,
      municipality: dto.municipality?.trim() || null,
      uf: this.optionalUf(dto.uf),
      timezone: this.optionalTimezone(dto.timezone),
      responsibleName: dto.responsibleName?.trim() || null,
      phone: Phone.normalizeOptional(dto.phone),
      status: 'RASCUNHO' as const,
    };
    let unitCode = '';
    try {
      await this.prisma.$transaction(async (tx) => {
        unitCode = await this.codes.next(tx, org.id, 'unit');
        const data = {
          id,
          tenantId: org.tenantId,
          organizationId: org.id,
          unitCode,
          ...fields,
        };
        await tx.unit.create({ data });
        await this.history.record(
          {
            tenantId: org.tenantId,
            objectType: 'Unit',
            objectId: id,
            from: null,
            to: 'RASCUNHO',
            reason: 'Criação',
          },
          tx,
        );
        await this.audit.record(
          {
            action: 'UNIT_CREATED',
            object: `Unit:${id}`,
            unitId: id,
            changes: { code: unitCode, name: fields.name },
          },
          tx,
        );
        await this.events.publish(
          'unit.created',
          { unitId: id, code: unitCode },
          { unitId: id },
          tx,
        );
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
    return this.get(id);
  }

  /** Carrega a unidade exigindo mesmo tenant e escopo para a permissão; senão 404. */
  private async findScoped(
    id: string,
    permission: 'unit:read' | 'unit:write' | 'unit:status',
  ) {
    const row = await this.prisma.unit.findFirst({
      where: { id, tenantId: currentTenantId() },
    });
    if (!row || !canAccessUnit(currentIdentity(), permission, row.id)) {
      throw new NotFoundError('Unidade');
    }
    return row;
  }

  /** Normaliza os campos informados para atualização. */
  private buildUpdateData(dto: UpdateUnitDto) {
    const data: Record<string, unknown> = {};
    if (dto.name !== undefined)
      data.name = OrganizationRules.requireText(dto.name, 'Nome');
    if (dto.address !== undefined) data.address = dto.address.trim() || null;
    if (dto.municipality !== undefined)
      data.municipality = dto.municipality.trim() || null;
    if (dto.uf !== undefined) data.uf = this.optionalUf(dto.uf);
    if (dto.timezone !== undefined)
      data.timezone = this.optionalTimezone(dto.timezone);
    if (dto.responsibleName !== undefined)
      data.responsibleName = dto.responsibleName.trim() || null;
    if (dto.phone !== undefined)
      data.phone = Phone.normalizeOptional(dto.phone);
    return data;
  }

  /** Lança erro com TODAS as pendências do checklist de ativação (BR-ORG-006). */
  private assertChecklist(
    unit: Parameters<typeof UnitRules.activationPending>[0],
  ): void {
    const pending = UnitRules.activationPending(unit);
    if (pending.length > 0) {
      throw new InvalidTransitionError(
        `Não é possível ativar a unidade. Pendências: ${pending.join(', ')}.`,
        pending,
      );
    }
  }

  /** Nome do evento de domínio para o novo estado. */
  private eventFor(status: string): string {
    if (status === 'ATIVA') return 'unit.activated';
    if (status === 'BLOQUEADA') return 'unit.blocked';
    return 'unit.inactivated';
  }

  /** UF opcional na criação. */
  private optionalUf(uf?: string): string | null {
    if (!uf) return null;
    return UnitRules.normalizeUf(uf);
  }

  /** Fuso opcional na criação (vazio = herda o da organização). */
  private optionalTimezone(timezone?: string): string | null {
    if (!timezone) return null;
    return UnitRules.validateTimezone(timezone);
  }

  /** Telefone formatado para exibição (a base guarda só dígitos). */
  private phoneForDisplay(phone: string | null): string | null {
    if (!phone) return null;
    return Phone.format(phone);
  }

  /** Converte para a resposta da API, indicando o fuso efetivo e sua origem (herdado ou próprio). */
  private toResponse(row: any, organizationTimezone: string) {
    const ownTimezone = row.timezone;
    return {
      id: row.id,
      organizationId: row.organizationId,
      code: row.unitCode,
      name: row.name,
      country: row.country,
      address: row.address,
      municipality: row.municipality,
      uf: row.uf,
      timezone: ownTimezone,
      effectiveTimezone: ownTimezone ?? organizationTimezone,
      timezoneSource: ownTimezone ? 'UNIT_OVERRIDE' : 'ORGANIZATION_INHERITED',
      responsibleName: row.responsibleName,
      phone: row.phone,
      phoneFormatted: this.phoneForDisplay(row.phone),
      status: row.status,
      rowVersion: row.row_version,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  /** Converte violação de unicidade (código da unidade) em 409. */
  private rethrowUnique(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError(
        'Já existe uma unidade com este código na organização.',
      );
    }
    throw error;
  }
}
