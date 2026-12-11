import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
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
import {
  assertTransition,
  CONFIG_TRANSITIONS,
} from '../../common/state/state-machine';
import { OrganizationRules } from '../../entities/organization.entity';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { OrgContextService } from '../shared/org-context.service';
import { StatusHistoryService } from '../shared/status-history.service';
import { CodeSequenceService } from '../shared/code-sequence.service';
import { canAccessUnit } from '../../common/security/authorization';
import { buildMeta } from '../../apresentation/dto/pagination.dto';
import {
  CreatePriceDto,
  CreateServiceDto,
  ListServicesQueryDto,
  PublishServiceDto,
  UpdateServiceDto,
} from '../../apresentation/dto/catalog.dto';

const FAR_FUTURE = new Date('9999-12-31T00:00:00Z').getTime();

/**
 * Catálogo de serviços/procedimentos versionado, com preços e fluxo
 * Rascunho → Aprovada → Publicada → Substituída (BR-ORG-015/016).
 * Versão publicada é imutável: mudanças geram nova versão.
 */
@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly events: DomainEventsService,
    private readonly codes: CodeSequenceService,
  ) {}

  /** Lista versões do catálogo com busca e filtros. */
  async list(query: ListServicesQueryDto) {
    const where: Prisma.CatalogServiceWhereInput = {
      tenantId: currentTenantId(),
    };
    if (query.kind) where.kind = query.kind as any;
    if (query.status) where.status = query.status as any;
    if (query.q) {
      where.OR = [
        { name: { contains: query.q, mode: 'insensitive' } },
        { code: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.catalogService.findMany({
        where,
        include: { specialty: true, priceRules: true },
        orderBy: [{ code: 'asc' }, { version: 'desc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.catalogService.count({ where }),
    ]);
    return {
      data: rows.map((row) => this.toResponse(row)),
      meta: buildMeta(query.page, query.limit, total),
    };
  }

  /** Detalhe de uma versão, com suas regras de preço. */
  async get(id: string) {
    return this.toResponse(await this.findInTenant(id));
  }

  /** Cria um serviço (versão 1, Rascunho). O código (CAT-0001...) é gerado pelo sistema. */
  async create(dto: CreateServiceDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const specialtyId = await this.validSpecialty(dto.specialtyId);
    let code = '';
    const created = await this.prisma.$transaction(async (tx) => {
      code = await this.codes.next(tx, org.id, 'catalog');
      const service = await tx.catalogService.create({
        data: {
          tenantId: org.tenantId,
          code,
          version: 1,
          kind: dto.kind as any,
          name: OrganizationRules.requireText(dto.name, 'Nome'),
          durationMinutes: dto.durationMinutes,
          requirements: dto.requirements?.trim() || null,
          specialtyId,
        },
      });
      await this.history.record(
        {
          tenantId: org.tenantId,
          objectType: 'CatalogService',
          objectId: service.id,
          from: null,
          to: 'DRAFT',
          reason: 'Criação',
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'CATALOG_CREATED',
          object: `CatalogService:${service.id}`,
          changes: { code, kind: dto.kind, name: dto.name },
        },
        tx,
      );
      return service;
    });
    return this.get(created.id);
  }

  /**
   * Itens do catálogo da organização com a configuração da unidade (disponibilidade e preço
   * próprio). Mostra a versão mais recente de cada código.
   */
  async listForUnit(unitId: string) {
    await this.assertUnitAccess(unitId, 'catalog:read');
    const services = await this.prisma.catalogService.findMany({
      where: { tenantId: currentTenantId() },
      include: { specialty: true, priceRules: true },
      orderBy: [{ code: 'asc' }, { version: 'desc' }],
    });
    const configs = await this.prisma.unitCatalogItem.findMany({
      where: { tenantId: currentTenantId(), unitId },
    });
    const latestByCode = new Map<string, (typeof services)[number]>();
    for (const service of services) {
      if (!latestByCode.has(service.code)) {
        latestByCode.set(service.code, service);
      }
    }
    return Array.from(latestByCode.values()).map((service) => {
      const config = configs.find((item) => item.serviceCode === service.code);
      return {
        ...this.toResponse(service),
        unitConfig: {
          configured: config !== undefined,
          available: config?.available ?? false,
          priceCents: config?.priceCents ?? null,
        },
      };
    });
  }

  /** Habilita/desabilita um item do catálogo na unidade e define o preço próprio (opcional). */
  async setUnitItem(
    unitId: string,
    serviceCode: string,
    available: boolean,
    priceCents?: number,
  ) {
    const unit = await this.assertUnitAccess(unitId, 'catalog:write');
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const exists = await this.prisma.catalogService.count({
      where: { tenantId: unit.tenantId, code: serviceCode },
    });
    if (exists === 0) {
      throw new NotFoundError('Item do catálogo');
    }
    const price = priceCents ?? null;
    await this.prisma.$transaction(async (tx) => {
      await tx.unitCatalogItem.upsert({
        where: { unitId_serviceCode: { unitId, serviceCode } },
        create: {
          tenantId: unit.tenantId,
          unitId,
          serviceCode,
          available,
          priceCents: price,
        },
        update: { available, priceCents: price },
      });
      await this.audit.record(
        {
          action: 'UNIT_CATALOG_CHANGED',
          object: `Unit:${unitId}`,
          unitId,
          changes: { serviceCode, available, priceCents: price },
        },
        tx,
      );
    });
    return { unitId, serviceCode, available, priceCents: price };
  }

  /** Confere que a unidade é do tenant e está no escopo do ator; senão 404. */
  private async assertUnitAccess(
    unitId: string,
    permission: 'catalog:read' | 'catalog:write',
  ) {
    const unit = await this.orgContext.assertUnitInTenant(unitId);
    if (!canAccessUnit(currentIdentity(), permission, unit.id)) {
      throw new NotFoundError('Unidade');
    }
    return unit;
  }

  /** Edita uma versão em Rascunho (aprovada/publicada não se altera). */
  async update(id: string, dto: UpdateServiceDto) {
    const current = await this.findInTenant(id);
    if (current.status !== 'DRAFT') {
      throw new ConflictError(
        'Somente versões em Rascunho podem ser editadas. Crie uma nova versão.',
      );
    }
    const data: Prisma.CatalogServiceUncheckedUpdateInput = {};
    if (dto.name !== undefined)
      data.name = OrganizationRules.requireText(dto.name, 'Nome');
    if (dto.durationMinutes !== undefined)
      data.durationMinutes = dto.durationMinutes;
    if (dto.requirements !== undefined)
      data.requirements = dto.requirements.trim();
    if (dto.specialtyId !== undefined)
      data.specialtyId = await this.validSpecialty(dto.specialtyId);
    await this.prisma.$transaction(async (tx) => {
      await tx.catalogService.update({ where: { id }, data });
      await this.audit.record(
        {
          action: 'CATALOG_UPDATED',
          object: `CatalogService:${id}`,
          changes: dto,
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Adiciona regra de preço a versão não publicada; vedado sobrepor vigência para o mesmo pagador. */
  async addPrice(id: string, dto: CreatePriceDto) {
    const service = await this.findInTenant(id);
    if (service.status === 'PUBLISHED' || service.status === 'SUPERSEDED') {
      throw new ConflictError(
        'Versão publicada não aceita novos preços. Crie uma nova versão.',
      );
    }
    const org = await this.orgContext.currentOrganization();
    const validFrom = new Date(dto.validFrom);
    const validTo = dto.validTo ? new Date(dto.validTo) : null;
    if (validTo !== null && validTo.getTime() <= validFrom.getTime()) {
      throw new ValidationError(
        'O fim da vigência deve ser posterior ao início.',
      );
    }
    const payerType = dto.payerType.trim().toUpperCase();
    await this.assertNoPriceOverlap(id, payerType, validFrom, validTo);
    await this.prisma.$transaction(async (tx) => {
      const price = await tx.priceRule.create({
        data: {
          tenantId: service.tenantId,
          serviceId: id,
          payerType,
          amountCents: dto.amountCents,
          currency: org.regionalConfig.currency,
          validFrom,
          validTo,
        },
      });
      await this.audit.record(
        {
          action: 'PRICE_ADDED',
          object: `PriceRule:${price.id}`,
          changes: { serviceId: id, amountCents: dto.amountCents, payerType },
        },
        tx,
      );
    });
    return this.get(id);
  }

  /** Aprova uma versão em Rascunho (exige ao menos um preço). */
  async approve(id: string) {
    const service = await this.findInTenant(id);
    assertTransition(
      CONFIG_TRANSITIONS,
      service.status,
      'APPROVED',
      'catálogo',
    );
    if (service.priceRules.length === 0) {
      throw new ValidationError(
        'Cadastre ao menos uma regra de preço antes de aprovar.',
      );
    }
    const approver = currentIdentity().userId;
    await this.prisma.$transaction(async (tx) => {
      await tx.catalogService.update({
        where: { id },
        data: { status: 'APPROVED', approvedBy: approver },
      });
      await tx.priceRule.updateMany({
        where: { serviceId: id, tenantId: service.tenantId },
        data: { approvedBy: approver },
      });
      await this.history.record(
        {
          tenantId: service.tenantId,
          objectType: 'CatalogService',
          objectId: id,
          from: 'DRAFT',
          to: 'APPROVED',
        },
        tx,
      );
      await this.audit.record(
        { action: 'CATALOG_APPROVED', object: `CatalogService:${id}` },
        tx,
      );
    });
    return this.get(id);
  }

  /**
   * Publica a versão aprovada e substitui a publicada anterior do mesmo código
   * (a anterior recebe fim de vigência e vira Substituída; histórico preservado).
   */
  async publish(id: string, dto: PublishServiceDto) {
    const service = await this.findInTenant(id);
    assertTransition(
      CONFIG_TRANSITIONS,
      service.status,
      'PUBLISHED',
      'catálogo',
    );
    const validFrom = new Date(dto.validFrom ?? Date.now());
    await this.prisma.$transaction(async (tx) => {
      const previous = await tx.catalogService.findMany({
        where: {
          tenantId: service.tenantId,
          code: service.code,
          status: 'PUBLISHED',
        },
      });
      for (const old of previous) {
        await tx.catalogService.update({
          where: { id: old.id },
          data: { status: 'SUPERSEDED', validTo: validFrom },
        });
        await this.history.record(
          {
            tenantId: service.tenantId,
            objectType: 'CatalogService',
            objectId: old.id,
            from: 'PUBLISHED',
            to: 'SUPERSEDED',
            reason: `Substituída pela versão ${service.version}`,
          },
          tx,
        );
      }
      await tx.catalogService.update({
        where: { id },
        data: { status: 'PUBLISHED', validFrom, publishedAt: new Date() },
      });
      await this.history.record(
        {
          tenantId: service.tenantId,
          objectType: 'CatalogService',
          objectId: id,
          from: 'APPROVED',
          to: 'PUBLISHED',
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'CATALOG_PUBLISHED',
          object: `CatalogService:${id}`,
          changes: { code: service.code, version: service.version },
        },
        tx,
      );
      await this.events.publish(
        'catalog.published',
        { serviceId: id, code: service.code, version: service.version },
        {},
        tx,
      );
    });
    return this.get(id);
  }

  /** Cria nova versão (Rascunho) a partir de uma versão publicada, copiando dados e preços. */
  async newVersion(id: string) {
    const source = await this.findInTenant(id);
    if (source.status !== 'PUBLISHED') {
      throw new ConflictError(
        'Só é possível versionar a partir de uma versão publicada.',
      );
    }
    const open = await this.prisma.catalogService.count({
      where: {
        tenantId: source.tenantId,
        code: source.code,
        status: { in: ['DRAFT', 'APPROVED'] },
      },
    });
    if (open > 0) {
      throw new ConflictError(
        'Já existe uma nova versão em andamento para este serviço.',
      );
    }
    const latest = await this.prisma.catalogService.aggregate({
      where: { tenantId: source.tenantId, code: source.code },
      _max: { version: true },
    });
    const created = await this.prisma.$transaction(async (tx) => {
      const copy = await tx.catalogService.create({
        data: {
          tenantId: source.tenantId,
          code: source.code,
          version: (latest._max.version ?? 1) + 1,
          kind: source.kind,
          name: source.name,
          durationMinutes: source.durationMinutes,
          requirements: source.requirements,
          specialtyId: source.specialtyId,
        },
      });
      for (const price of source.priceRules) {
        await tx.priceRule.create({
          data: {
            tenantId: source.tenantId,
            serviceId: copy.id,
            payerType: price.payerType,
            amountCents: price.amountCents,
            currency: price.currency,
            validFrom: price.validFrom,
            validTo: price.validTo,
          },
        });
      }
      await this.history.record(
        {
          tenantId: source.tenantId,
          objectType: 'CatalogService',
          objectId: copy.id,
          from: null,
          to: 'DRAFT',
          reason: `Nova versão de ${source.version}`,
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'CATALOG_VERSION_CREATED',
          object: `CatalogService:${copy.id}`,
          changes: { code: source.code, version: copy.version },
        },
        tx,
      );
      return copy;
    });
    return this.get(created.id);
  }

  /** Histórico de estados de uma versão. */
  async getHistory(id: string) {
    await this.findInTenant(id);
    return this.history.list(currentTenantId(), 'CatalogService', id);
  }

  /** Busca versão do tenant com preços e especialidade ou 404. */
  private async findInTenant(id: string) {
    const row = await this.prisma.catalogService.findFirst({
      where: { id, tenantId: currentTenantId() },
      include: {
        priceRules: { orderBy: { validFrom: 'asc' } },
        specialty: true,
      },
    });
    if (!row) {
      throw new NotFoundError('Serviço');
    }
    return row;
  }

  /** Valida a especialidade (se informada) no tenant. */
  private async validSpecialty(id?: string): Promise<string | null> {
    if (!id) {
      return null;
    }
    const found = await this.prisma.specialty.findFirst({
      where: { id, tenantId: currentTenantId(), active: true },
    });
    if (!found) {
      throw new ValidationError('Especialidade inválida ou inativa.');
    }
    return id;
  }

  /** Impede duas regras do mesmo pagador com vigências sobrepostas. */
  private async assertNoPriceOverlap(
    serviceId: string,
    payerType: string,
    from: Date,
    to: Date | null,
  ) {
    const others = await this.prisma.priceRule.findMany({
      where: { serviceId, tenantId: currentTenantId(), payerType },
    });
    const newEnd = to?.getTime() ?? FAR_FUTURE;
    const overlaps = others.some((other) => {
      const otherEnd = other.validTo?.getTime() ?? FAR_FUTURE;
      return from.getTime() < otherEnd && other.validFrom.getTime() < newEnd;
    });
    if (overlaps) {
      throw new ConflictError(
        'Já existe preço para este pagador com vigência sobreposta.',
      );
    }
  }

  /** Resposta da versão do catálogo. */
  private toResponse(row: any) {
    let specialty: any = null;
    if (row.specialty) {
      specialty = {
        id: row.specialty.id,
        code: row.specialty.code,
        name: row.specialty.name,
      };
    }
    return {
      id: row.id,
      code: row.code,
      version: row.version,
      kind: row.kind,
      name: row.name,
      durationMinutes: row.durationMinutes,
      requirements: row.requirements,
      status: row.status,
      specialty,
      validFrom: row.validFrom,
      validTo: row.validTo,
      publishedAt: row.publishedAt,
      prices: (row.priceRules ?? []).map((p: any) => ({
        id: p.id,
        payerType: p.payerType,
        amountCents: p.amountCents,
        currency: p.currency,
        validFrom: p.validFrom,
        validTo: p.validTo,
      })),
    };
  }
}
