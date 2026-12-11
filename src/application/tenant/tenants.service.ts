import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomBytes, randomUUID } from 'node:crypto';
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
import { sha256 } from '../../common/security/crypto';
import { OrganizationRules } from '../../entities/organization.entity';
import { UnitRules } from '../../entities/unit.entity';
import { PersonName } from '../../entities/person-name';
import { Phone } from '../../entities/phone';
import { CodeGenerator } from '../../entities/codes';
import {
  CnpjLookupService,
  CnpjRegistration,
} from '../organization/cnpj-lookup';
import {
  buildMeta,
  PaginationQueryDto,
} from '../../apresentation/dto/pagination.dto';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { IdempotencyService } from '../shared/idempotency.service';
import { StatusHistoryService } from '../shared/status-history.service';
import {
  CreateTenantDto,
  UpdateTenantStatusDto,
} from '../../apresentation/dto/organization.dto';

const INVITE_TTL_DAYS = 7;

/** Provisionamento de tenants (administrador da plataforma). */
@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly events: DomainEventsService,
    private readonly history: StatusHistoryService,
    private readonly idempotency: IdempotencyService,
    private readonly cnpjLookup: CnpjLookupService,
  ) {}

  /**
   * Cria tenant + organização (Rascunho) + primeiro administrador convidado em UMA
   * transação (BR-ORG-001): ou tudo é criado ou nada. Devolve o token do convite
   * uma única vez, para o administrador da plataforma entregar ao cliente.
   */
  create(dto: CreateTenantDto, idempotencyKey?: string) {
    return this.idempotency.run(
      currentTenantId(),
      idempotencyKey,
      'POST /tenants',
      () => this.provision(dto),
    );
  }

  /**
   * Visão do painel ADM: organizações com código, situação e suas unidades (código, nome,
   * estado e localidade). Não traz usuários, profissionais, recursos nem catálogo.
   */
  async list() {
    const rows = await this.prisma.tenant.findMany({
      where: { organization: { isNot: null } },
      orderBy: { createdAt: 'desc' },
      include: {
        organization: {
          include: { units: { orderBy: { unitCode: 'asc' } } },
        },
      },
    });
    return rows.map((row) => ({
      tenantId: row.id,
      status: row.status,
      createdAt: row.createdAt,
      organization: {
        id: row.organization!.id,
        code: row.organization!.code,
        legalName: row.organization!.legalName,
        tradeName: row.organization!.tradeName,
        cnpjDigits: row.organization!.cnpjDigits,
        status: row.organization!.status,
        city: row.organization!.city,
        state: row.organization!.state,
      },
      units: row.organization!.units.map((unit) => ({
        id: unit.id,
        code: unit.unitCode,
        name: unit.name,
        status: unit.status,
        municipality: unit.municipality,
        uf: unit.uf,
      })),
    }));
  }

  /** Consulta cadastral de CNPJ para o formulário de criação de organização (painel ADM). */
  lookupCnpj(cnpj: string) {
    return this.cnpjLookup.lookup(cnpj);
  }

  /**
   * Histórico de estados da organização, do tenant e de suas unidades, do mais recente ao
   * mais antigo. Exibido somente no painel ADM.
   */
  async stateHistory(tenantId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { tenantId },
      include: { units: true },
    });
    if (!organization) {
      throw new NotFoundError('Tenant');
    }
    const unitById = new Map(organization.units.map((unit) => [unit.id, unit]));
    const objectIds = [
      organization.id,
      tenantId,
      ...organization.units.map((unit) => unit.id),
    ];
    const rows = await this.prisma.statusHistory.findMany({
      where: { tenantId, objectId: { in: objectIds } },
      orderBy: { occurredAt: 'desc' },
    });
    return rows.map((row) => {
      const unit = unitById.get(row.objectId);
      return {
        id: row.id,
        objectType: row.objectType,
        objectId: row.objectId,
        objectLabel: unit?.unitCode ?? organization.code,
        fromStatus: row.fromStatus,
        toStatus: row.toStatus,
        reason: row.reason,
        occurredAt: row.occurredAt,
      };
    });
  }

  /** Logs administrativos de todas as organizações (painel ADM), com filtros e paginação. */
  async auditLogs(query: PlatformAuditQuery) {
    const where: Record<string, unknown> = {};
    if (query.tenantId) {
      where.tenantId = query.tenantId;
    }
    if (query.action) {
      where.action = { contains: query.action, mode: 'insensitive' };
    }
    const range: Record<string, Date> = {};
    if (query.from) range.gte = new Date(query.from);
    if (query.to) range.lte = new Date(query.to);
    if (query.from || query.to) {
      where.occurredAt = range;
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.audit.findMany({
        where,
        orderBy: [{ occurredAt: 'desc' }, { eventId: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.audit.count({ where }),
    ]);
    return { data: items, meta: buildMeta(query.page, query.limit, total) };
  }

  /**
   * Convites de uma organização (painel ADM), do mais recente ao mais antigo, com o e-mail do
   * destinatário. Status: PENDING, ACCEPTED, EXPIRED (pendente vencido) ou CANCELED
   * (substituído por reenvio ou revogado). Nunca devolve token nem hash.
   */
  async listInvites(tenantId: string) {
    await this.assertTenantExists(tenantId);
    const rows = await this.prisma.invite.findMany({
      where: { tenantId },
      include: { user: { select: { email: true, name: true, status: true } } },
      orderBy: { createdAt: 'desc' },
    });
    const seenUsers = new Set<string>();
    return rows.map((row) => {
      const isLatest = !seenUsers.has(row.userId);
      seenUsers.add(row.userId);
      const status = TenantsService.inviteDisplayStatus(
        row.status,
        row.expiresAt,
      );
      return {
        id: row.id,
        email: row.user.email,
        name: row.user.name,
        status,
        expiresAt: row.expiresAt,
        createdAt: row.createdAt,
        acceptedAt: row.acceptedAt,
        // só o convite mais recente de um usuário ainda Convidado pode ser reenviado
        canResend:
          isLatest && row.user.status === 'INVITED' && status !== 'ACCEPTED',
      };
    });
  }

  /**
   * Reenvia um convite: revoga os pendentes do usuário e gera novo token (o link anterior
   * deixa de valer). O token é devolvido uma única vez; só o hash é gravado.
   */
  async resendInvite(tenantId: string, inviteId: string) {
    const invite = await this.prisma.invite.findFirst({
      where: { id: inviteId, tenantId },
      include: { user: true },
    });
    if (!invite) {
      throw new NotFoundError('Convite');
    }
    if (invite.user.status !== 'INVITED') {
      throw new ConflictError(
        'Só é possível reenviar convite a usuário com status Convidado.',
      );
    }
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000);
    await this.prisma.$transaction(async (tx) => {
      await tx.invite.updateMany({
        where: { userId: invite.userId, tenantId, status: 'PENDING' },
        data: { status: 'REVOKED' },
      });
      await tx.invite.create({
        data: {
          tenantId,
          userId: invite.userId,
          tokenHash: sha256(token),
          expiresAt,
          invitedBy: currentIdentity().userId,
        },
      });
      await this.audit.record(
        {
          tenantId,
          action: 'INVITE_RESENT',
          object: `User:${invite.userId}`,
        },
        tx,
      );
    });
    return { invite: { email: invite.user.email, token, expiresAt } };
  }

  /** Garante que o tenant existe e tem organização; senão, NotFound. */
  private async assertTenantExists(tenantId: string) {
    const organization = await this.prisma.organization.findUnique({
      where: { tenantId },
    });
    if (!organization) {
      throw new NotFoundError('Tenant');
    }
  }

  /** Status exibido do convite: pendente vencido vira EXPIRED; revogado vira CANCELED. */
  private static inviteDisplayStatus(
    status: 'PENDING' | 'ACCEPTED' | 'REVOKED',
    expiresAt: Date,
  ): 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'CANCELED' {
    if (status === 'REVOKED') {
      return 'CANCELED';
    }
    if (status === 'PENDING' && expiresAt.getTime() <= Date.now()) {
      return 'EXPIRED';
    }
    return status;
  }

  /** Suspende ou reativa um tenant (bloqueia o acesso de todos os seus usuários). */
  async updateStatus(tenantId: string, dto: UpdateTenantStatusDto) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
    });
    if (
      !tenant ||
      !(await this.prisma.organization.findUnique({ where: { tenantId } }))
    ) {
      throw new NotFoundError('Tenant');
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.tenant.update({
        where: { id: tenantId },
        data: { status: dto.status as any },
      });
      await this.history.record(
        {
          tenantId,
          objectType: 'Tenant',
          objectId: tenantId,
          from: tenant.status,
          to: dto.status,
          reason: dto.reason,
        },
        tx,
      );
      await this.audit.record(
        {
          tenantId,
          action: 'TENANT_STATUS_CHANGED',
          object: `Tenant:${tenantId}`,
          changes: { from: tenant.status, to: dto.status, reason: dto.reason },
        },
        tx,
      );
    });
    return { tenantId, status: dto.status };
  }

  /**
   * Define razão social, nome fantasia e endereço da organização. Quando a consulta oficial
   * de CNPJ encontra o cadastro, os dados oficiais prevalecem e o endereço fica somente
   * leitura (CNPJ_LOOKUP). Sem retorno oficial, vale o preenchimento manual informado.
   */
  private async resolveCompanyData(dto: CreateTenantDto, cnpjDigits: string) {
    const lookup = await this.cnpjLookup.lookup(cnpjDigits);
    const registration = (lookup as { registration?: CnpjRegistration })
      .registration;
    if (lookup.status === 'FOUND' && registration) {
      return {
        legalName: OrganizationRules.requireText(
          registration.legalName ?? dto.legalName,
          'Razão social',
        ),
        tradeName: OrganizationRules.requireText(
          registration.tradeName || dto.tradeName || registration.legalName,
          'Nome fantasia',
        ),
        addressSource: 'CNPJ_LOOKUP',
        address: {
          zipCode: registration.zipCode,
          street: registration.street,
          streetNumber: registration.streetNumber,
          complement: registration.complement,
          district: registration.district,
          city: registration.municipality,
          state: registration.uf,
        },
      };
    }
    const state = dto.state?.trim();
    return {
      legalName: OrganizationRules.requireText(dto.legalName, 'Razão social'),
      tradeName: OrganizationRules.requireText(dto.tradeName, 'Nome fantasia'),
      addressSource: 'MANUAL',
      address: {
        zipCode: dto.zipCode?.trim() || null,
        street: dto.street?.trim() || null,
        streetNumber: dto.streetNumber?.trim() || null,
        complement: dto.complement?.trim() || null,
        district: dto.district?.trim() || null,
        city: dto.city?.trim() || null,
        state: state ? UnitRules.normalizeUf(state) : null,
      },
    };
  }

  /** Executa o provisionamento transacional. */
  private async provision(dto: CreateTenantDto) {
    const cnpjDigits = OrganizationRules.normalizeCnpj(dto.cnpj);
    const contactEmail = OrganizationRules.validateEmail(dto.contactEmail);
    const adminEmail = OrganizationRules.validateEmail(dto.adminEmail);
    const adminName = PersonName.validate(
      dto.adminName,
      'Nome do administrador',
    );
    const adminPhone = Phone.normalizeOptional(dto.adminPhone);
    const company = await this.resolveCompanyData(dto, cnpjDigits);
    const { legalName, tradeName } = company;
    const regional = await this.prisma.regionalConfiguration.findUnique({
      where: { id: dto.regionalConfigId },
    });
    if (!regional || !regional.active) {
      throw new ValidationError(
        'Configuração regional inválida ou indisponível.',
      );
    }

    const tenantId = randomUUID();
    const organizationId = randomUUID();
    const userId = randomUUID();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000);

    try {
      await this.prisma.$transaction(async (tx) => {
        await tx.tenant.create({
          data: { id: tenantId, key: randomBytes(32).toString('hex') },
        });
        await tx.organization.create({
          data: {
            id: organizationId,
            tenantId,
            legalName,
            tradeName,
            cnpjDigits,
            code: CodeGenerator.organizationCode(),
            contactEmail,
            ...company.address,
            addressSource: company.addressSource,
            taxProfile: dto.taxProfile as any,
            regionalConfigId: regional.id,
            status: 'DRAFT',
          },
        });
        await tx.user.create({
          data: {
            id: userId,
            tenantId,
            email: adminEmail,
            name: adminName,
            phone: adminPhone,
            status: 'INVITED',
          },
        });
        await tx.membership.create({
          data: { tenantId, userId, role: 'ORG_ADMIN' },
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
            objectType: 'Organization',
            objectId: organizationId,
            from: null,
            to: 'DRAFT',
            reason: 'Provisionamento',
          },
          tx,
        );
        await this.audit.record(
          {
            tenantId,
            action: 'ORGANIZATION_CREATED',
            object: `Organization:${organizationId}`,
            changes: {
              legalName,
              tradeName,
              cnpjDigits,
              taxProfile: dto.taxProfile,
            },
          },
          tx,
        );
        await this.events.publish(
          'organization.created',
          { organizationId, tenantId },
          { tenantId },
          tx,
        );
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictError(
          'CNPJ ou e-mail do administrador não disponível para cadastro.',
        );
      }
      throw error;
    }
    return {
      tenantId,
      organizationId,
      status: 'DRAFT',
      adminInvite: { email: adminEmail, token, expiresAt },
    };
  }
}

/** Filtros dos logs administrativos do painel ADM. */
export interface PlatformAuditQuery extends PaginationQueryDto {
  tenantId?: string;
  action?: string;
  from?: string;
  to?: string;
}
