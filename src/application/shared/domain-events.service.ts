import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  currentContext,
  currentTenantId,
} from '../../common/context/request-context';
import { sanitizeForAudit } from '../../common/security/sanitize';

type Db = PrismaService | Prisma.TransactionClient;

/**
 * Publica eventos de domínio (organization.created, unit.blocked, ...) em uma
 * tabela de outbox, na mesma transação da mudança. Consumidores futuros leem de lá.
 */
@Injectable()
export class DomainEventsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Grava o evento com tenant_id e correlation_id (BR-ORG-007). */
  async publish(
    type: string,
    payload: Record<string, unknown>,
    options: { unitId?: string; tenantId?: string } = {},
    db: Db = this.prisma,
  ): Promise<void> {
    const tenantId = options.tenantId ?? currentTenantId();
    await db.domainEvent.create({
      data: {
        tenantId,
        unitId: options.unitId ?? null,
        type,
        payload: sanitizeForAudit(payload) as Prisma.InputJsonValue,
        correlationId: currentContext().correlationId,
      },
    });
  }
}
