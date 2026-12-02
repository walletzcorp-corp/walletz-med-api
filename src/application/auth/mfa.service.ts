import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuthIdentity } from '../../common/security/authorization';
import { decryptSecret, encryptSecret } from '../../common/security/crypto';
import {
  generateTotpSecret,
  otpAuthUri,
  verifyTotp,
} from '../../common/security/totp';
import {
  ForbiddenError,
  ValidationError,
} from '../../common/errors/common.errors';
import { AuditService } from '../shared/audit.service';

const ISSUER = 'Walletz Med';

/** MFA por TOTP (app autenticador). O segredo é guardado criptografado. */
@Injectable()
export class MfaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Gera um segredo novo (ainda não ativo) e devolve a URI para o QR code. */
  async setup(identity: AuthIdentity) {
    const secret = generateTotpSecret();
    await this.prisma.user.update({
      where: { id: identity.userId },
      data: { mfaSecret: encryptSecret(secret), mfaEnabled: false },
    });
    return { secret, otpauthUri: otpAuthUri(secret, identity.email, ISSUER) };
  }

  /** Ativa o MFA depois de provar posse do segredo com um código válido. */
  async enable(identity: AuthIdentity, code: string): Promise<void> {
    const secret = await this.readSecret(identity.userId);
    if (!secret || !verifyTotp(secret, code)) {
      throw new ValidationError('Código MFA inválido.');
    }
    await this.prisma.user.update({
      where: { id: identity.userId },
      data: { mfaEnabled: true },
    });
    await this.audit.record({
      action: 'MFA_ENABLED',
      object: `User:${identity.userId}`,
    });
  }

  /** Desativa o MFA mediante código válido. */
  async disable(identity: AuthIdentity, code: string): Promise<void> {
    await this.assertCode(identity.userId, code);
    await this.prisma.user.update({
      where: { id: identity.userId },
      data: { mfaEnabled: false, mfaSecret: null },
    });
    await this.audit.record({
      action: 'MFA_DISABLED',
      object: `User:${identity.userId}`,
    });
  }

  /** Confere um código MFA do usuário; lança erro se ausente ou inválido. */
  async assertCode(userId: string, code: string | undefined): Promise<void> {
    const secret = await this.readSecret(userId);
    if (!secret || !code || !verifyTotp(secret, code)) {
      throw new ForbiddenError('MFA_REQUIRED: informe um código MFA válido.');
    }
  }

  /**
   * Ação crítica (BR-ORG-010): se o ator habilitou MFA, exige código válido
   * no cabeçalho x-mfa-code; sem ele a ação não é executada.
   */
  async assertCriticalAction(
    identity: AuthIdentity,
    code: string | undefined,
  ): Promise<void> {
    if (!identity.mfaEnabled) {
      return;
    }
    try {
      await this.assertCode(identity.userId, code);
    } catch (error) {
      await this.audit.record({
        action: 'CRITICAL_ACTION_MFA_FAILED',
        object: `User:${identity.userId}`,
        result: 'DENIED',
      });
      throw error;
    }
  }

  /** Lê e descriptografa o segredo guardado, se existir. */
  private async readSecret(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.mfaSecret) {
      return null;
    }
    return decryptSecret(user.mfaSecret);
  }
}
