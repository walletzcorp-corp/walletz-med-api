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

  /** Lista tenants com dados mínimos de provisionamento (sem dados de negócio). */
  async list() {
    const rows = await this.prisma.tenant.findMany({
      where: { organization: { isNot: null } },
      orderBy: { createdAt: 'desc' },
      include: { organization: true },
    });
    return rows.map((row) => ({
      tenantId: row.id,
      status: row.status,
      createdAt: row.createdAt,
      organization: {
        id: row.organization!.id,
        legalName: row.organization!.legalName,
        tradeName: row.organization!.tradeName,
        status: row.organization!.status,
      },
    }));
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

  /** Executa o provisionamento transacional. */
  private async provision(dto: CreateTenantDto) {
    const cnpjDigits = OrganizationRules.normalizeCnpj(dto.cnpj);
    const legalName = OrganizationRules.requireText(
      dto.legalName,
      'Razão social',
    );
    const tradeName = OrganizationRules.requireText(
      dto.tradeName,
      'Nome fantasia',
    );
    const contactEmail = OrganizationRules.validateEmail(dto.contactEmail);
    const adminEmail = OrganizationRules.validateEmail(dto.adminEmail);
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
            contactEmail,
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
            name: dto.adminName.trim(),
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
