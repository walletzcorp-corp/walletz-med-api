import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ValidationError } from '../../common/errors/common.errors';

/** Garante que reenviar a mesma chave de idempotência devolve o mesmo resultado (BR-ORG-020). */
@Injectable()
export class IdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Executa a operação uma única vez por (tenant, chave, rota).
   * Sem chave, apenas executa. Com chave repetida, devolve a resposta guardada.
   */
  async run<T>(
    tenantId: string,
    key: string | undefined,
    route: string,
    operation: () => Promise<T>,
  ): Promise<T> {
    if (!key) {
      return operation();
    }
    if (key.length > 100) {
      throw new ValidationError('Idempotency-Key deve ter até 100 caracteres.');
    }
    const existing = await this.prisma.idempotencyKey.findUnique({
      where: { tenantId_key_route: { tenantId, key, route } },
    });
    if (existing) {
      return existing.response as T;
    }
    const result = await operation();
    await this.prisma.idempotencyKey
      .create({
        data: {
          tenantId,
          key,
          route,
          statusCode: 201,
          response: JSON.parse(JSON.stringify(result)) as Prisma.InputJsonValue,
        },
      })
      .catch(() => undefined); // corrida: outra requisição gravou primeiro
    return result;
  }
}
