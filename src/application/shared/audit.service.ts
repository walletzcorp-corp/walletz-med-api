import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { currentContext } from '../../common/context/request-context';
import { sanitizeForAudit } from '../../common/security/sanitize';
import { PaginationQueryDto } from '../../apresentation/dto/pagination.dto';

export type AuditResult = 'SUCCESS' | 'DENIED' | 'FAILURE';
type Db = PrismaService | Prisma.TransactionClient;

export interface AuditParams {
  action: string;
  object: string;
  result?: AuditResult;
  unitId?: string | null;
  changes?: unknown;
  /** Só para fluxos sem identidade (login, provisionamento, bootstrap). */
  tenantId?: string;
  actorType?: 'USER' | 'SYSTEM' | 'BOOTSTRAP' | 'SUPPORT';
  actorId?: string | null;
  actorRole?: string | null;
}

export interface AuditFilter extends PaginationQueryDto {
  action?: string;
  from?: string;
  to?: string;
}

/** Registro de auditoria administrativa, append-only e sempre filtrado por tenant. */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Grava um evento. Ator, tenant, origem e correlation_id vêm do contexto da
   * requisição. Pode participar de uma transação (db) para ser atômico com a mudança.
   * Segredos são removidos de "changes" antes de gravar.
   */
  async record(params: AuditParams, db: Db = this.prisma): Promise<string> {
    const context = currentContext();
    const identity = context.identity;
    const tenantId = params.tenantId ?? identity?.tenantId;
    if (!tenantId) {
      throw new Error('Auditoria sem tenant: erro de segurança (BR-ORG-007).');
    }
    const actorId = this.resolveActorId(params, identity?.userId);
    const actorType = this.resolveActorType(
      params,
      actorId,
      identity?.supportAccessId,
    );
    const eventId = randomUUID();
    await db.audit.create({
      data: {
        eventId,
        tenantId,
        unitId: params.unitId ?? null,
        actorType,
        actor: actorId,
        actorRole: params.actorRole ?? this.primaryRole(identity),
        action: params.action,
        object: params.object,
        result: params.result ?? 'SUCCESS',
        origin: this.buildOrigin(
          context.origin,
          context.ip,
          identity?.supportAccessId,
        ),
        changes: sanitizeForAudit(params.changes) as Prisma.InputJsonValue,
        correlationId: context.correlationId,
      },
    });
    return eventId;
  }

  /**
   * Consulta paginada dos eventos DO TENANT informado, com filtros opcionais
   * de ação e período. Sem rota de edição: a tabela é append-only.
   */
  async list(tenantId: string, filter: AuditFilter) {
    const where: Prisma.AuditWhereInput = { tenantId };
    if (filter.action) {
      where.action = { contains: filter.action, mode: 'insensitive' };
    }
    if (filter.from || filter.to) {
      where.occurredAt = {};
      if (filter.from) {
        where.occurredAt.gte = new Date(filter.from);
      }
      if (filter.to) {
        where.occurredAt.lte = new Date(filter.to);
      }
    }
    const [items, total] = await this.prisma.$transaction([
      this.prisma.audit.findMany({
        where,
        orderBy: [{ occurredAt: 'desc' }, { eventId: 'asc' }],
        skip: (filter.page - 1) * filter.limit,
        take: filter.limit,
      }),
      this.prisma.audit.count({ where }),
    ]);
    return {
      data: items,
      meta: {
        page: filter.page,
        limit: filter.limit,
        total,
        totalPages: Math.ceil(total / filter.limit),
      },
    };
  }

  /** Origem do evento; em sessão de suporte inclui o acesso autorizado que o permitiu. */
  private buildOrigin(origin: string, ip: string, supportAccessId?: string) {
    const base = `${origin} ip=${ip}`;
    if (supportAccessId) {
      return `${base} support_access=${supportAccessId}`;
    }
    return base;
  }

  /** Identificador do ator: explícito, da identidade, ou nulo. */
  private resolveActorId(
    params: AuditParams,
    identityUserId?: string,
  ): string | null {
    if (params.actorId !== undefined) {
      return params.actorId;
    }
    return identityUserId ?? null;
  }

  /**
   * Tipo do ator. Sem ator identificado, o tipo precisa declarar explicitamente
   * SYSTEM ou BOOTSTRAP; caso contrário o evento é gravado como SYSTEM.
   */
  private resolveActorType(
    params: AuditParams,
    actorId: string | null,
    supportAccessId?: string,
  ): string {
    if (params.actorType) {
      return params.actorType;
    }
    if (supportAccessId) {
      return 'SUPPORT';
    }
    if (actorId === null) {
      return 'SYSTEM';
    }
    return 'USER';
  }

  /** Papel principal do ator, para rastreabilidade. */
  private primaryRole(identity?: {
    grants: Array<{ role: string }>;
  }): string | null {
    if (!identity || identity.grants.length === 0) {
      return null;
    }
    return identity.grants.map((grant) => grant.role).join(',');
  }
}
