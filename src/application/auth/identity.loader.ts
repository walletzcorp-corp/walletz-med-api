import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AuthIdentity,
  MembershipGrant,
} from '../../common/security/authorization';
import { UnauthorizedError } from '../../common/errors/common.errors';
import { RoleName } from '../../common/security/permissions';

export interface TokenPayload {
  sub: string;
  tid: string;
  sid?: string; // sessão de suporte assistido
  iat?: number; // emissão do token (segundos)
}

/**
 * Monta a identidade a partir do banco a cada requisição.
 * Assim bloqueios, revogações e vencimentos de vínculo valem imediatamente,
 * mesmo com token ainda não expirado.
 */
@Injectable()
export class IdentityLoader {
  constructor(private readonly prisma: PrismaService) {}

  /** Carrega e valida usuário, tenant e vínculos vigentes. Lança 401 se algo estiver inválido. */
  async load(payload: TokenPayload): Promise<AuthIdentity> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: { memberships: true, tenant: true },
    });
    if (!user || user.status !== 'ACTIVE' || user.tenantId !== payload.tid) {
      throw new UnauthorizedError('Sessão inválida.');
    }
    if (this.issuedBeforeReset(payload, user.tokensValidAfter)) {
      throw new UnauthorizedError('Sessão encerrada. Entre novamente.');
    }
    if (user.tenant.status !== 'ACTIVE') {
      throw new UnauthorizedError('Tenant indisponível.');
    }
    if (payload.sid) {
      return this.loadSupportIdentity(user, payload.sid);
    }
    const grants: MembershipGrant[] = user.memberships.map((m) => ({
      role: m.role as RoleName,
      unitId: m.unitId,
      startsAt: m.startsAt,
      endsAt: m.endsAt,
      status: m.status,
    }));
    return {
      userId: user.id,
      tenantId: user.tenantId,
      email: user.email,
      mfaEnabled: user.mfaEnabled,
      grants,
    };
  }

  /** Token emitido antes da última redefinição de senha não vale mais. */
  private issuedBeforeReset(
    payload: TokenPayload,
    validAfter: Date | null,
  ): boolean {
    if (!validAfter || payload.iat === undefined) {
      return false;
    }
    return payload.iat < Math.floor(validAfter.getTime() / 1000);
  }

  /**
   * Sessão assistida: só vale com acesso APROVADO, não revogado e dentro da janela.
   * Concede somente o papel SUPPORT (leitura) no tenant aprovado; fora da janela, 401.
   */
  private async loadSupportIdentity(
    user: { id: string; email: string; mfaEnabled: boolean },
    accessId: string,
  ): Promise<AuthIdentity> {
    const now = new Date();
    const access = await this.prisma.supportAccess.findFirst({
      where: {
        id: accessId,
        supportUserId: user.id,
        status: 'APPROVED',
        revokedAt: null,
        startsAt: { lte: now },
        endsAt: { gt: now },
      },
    });
    if (!access) {
      throw new UnauthorizedError('Acesso de suporte expirado ou revogado.');
    }
    return {
      userId: user.id,
      tenantId: access.tenantId,
      email: user.email,
      mfaEnabled: user.mfaEnabled,
      supportAccessId: access.id,
      grants: [
        {
          role: 'SUPPORT',
          unitId: null,
          startsAt: access.startsAt,
          endsAt: access.endsAt,
          status: 'ACTIVE',
        },
      ],
    };
  }
}
