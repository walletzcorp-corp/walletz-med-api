import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenantId } from '../../common/context/request-context';
import {
  ConflictError,
  NotFoundError,
} from '../../common/errors/common.errors';

/** Acesso à organização do tenant ativo e utilitários de concorrência otimista. */
@Injectable()
export class OrgContextService {
  constructor(private readonly prisma: PrismaService) {}

  /** Organização do tenant ATIVO (derivado da identidade; nunca de parâmetro do cliente). */
  async currentOrganization() {
    const organization = await this.prisma.organization.findUnique({
      where: { tenantId: currentTenantId() },
      include: { regionalConfig: true },
    });
    if (!organization) {
      throw new NotFoundError('Organização');
    }
    return organization;
  }

  /** Garante que a unidade pertence ao tenant ativo; senão 404 (sem revelar outros tenants). */
  async assertUnitInTenant(unitId: string) {
    const unit = await this.prisma.unit.findFirst({
      where: { id: unitId, tenantId: currentTenantId() },
    });
    if (!unit) {
      throw new NotFoundError('Unidade');
    }
    return unit;
  }

  /** Falha com 409 quando a atualização por row_version não afetou nenhuma linha (BR-ORG-012). */
  assertUpdated(count: number): void {
    if (count === 0) {
      throw new ConflictError(
        'O registro foi alterado por outra operação. Recarregue e tente novamente.',
      );
    }
  }
}
