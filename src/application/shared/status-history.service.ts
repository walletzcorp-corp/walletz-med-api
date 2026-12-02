import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { currentContext } from '../../common/context/request-context';

type Db = PrismaService | Prisma.TransactionClient;

/** Histórico append-only de mudanças de estado (organização, unidade, usuário, vínculo...). */
@Injectable()
export class StatusHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  /** Registra uma transição de estado com motivo e ator. */
  async record(
    params: {
      tenantId: string;
      objectType: string;
      objectId: string;
      from: string | null;
      to: string;
      reason?: string | null;
    },
    db: Db = this.prisma,
  ): Promise<void> {
    await db.statusHistory.create({
      data: {
        tenantId: params.tenantId,
        objectType: params.objectType,
        objectId: params.objectId,
        fromStatus: params.from,
        toStatus: params.to,
        reason: params.reason ?? null,
        actorId: currentContext().identity?.userId ?? null,
      },
    });
  }

  /** Lista o histórico de um objeto DO TENANT informado, do mais recente ao mais antigo. */
  list(tenantId: string, objectType: string, objectId: string) {
    return this.prisma.statusHistory.findMany({
      where: { tenantId, objectType, objectId },
      orderBy: { occurredAt: 'desc' },
    });
  }
}
