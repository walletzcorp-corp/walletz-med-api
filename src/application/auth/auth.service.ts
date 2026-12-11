import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';
import {
  assertPasswordPolicy,
  hashPassword,
  verifyPassword,
} from '../../common/security/password';
import { sha256 } from '../../common/security/crypto';
import { verifyTotp } from '../../common/security/totp';
import { decryptSecret } from '../../common/security/crypto';
import {
  AuthIdentity,
  unitScopeFor,
} from '../../common/security/authorization';
import { PERMISSIONS } from '../../common/security/permissions';
import {
  MfaRequiredError,
  UnauthorizedError,
  ValidationError,
} from '../../common/errors/common.errors';
import { AuditService } from '../shared/audit.service';
import { StatusHistoryService } from '../shared/status-history.service';
import { TokenPayload } from './identity.loader';
import { OidcSsoProvider, SsoProviderInfo } from './sso.provider';

const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;
const GENERIC_LOGIN_ERROR = 'Credenciais inválidas.';

/** Autenticação: login com senha (+MFA), aceite de convite, perfil e SSO. */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly oidc: OidcSsoProvider,
  ) {}

  /**
   * Autentica por e-mail e senha (e código MFA quando habilitado).
   * Mensagem de erro idêntica para usuário inexistente e senha errada.
   * Bloqueia temporariamente após 5 falhas seguidas.
   */
  async login(email: string, password: string, mfaCode?: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (!user) {
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
    }
    const audit = (action: string, result: 'SUCCESS' | 'DENIED' | 'FAILURE') =>
      this.audit.record({
        action,
        object: `User:${user.id}`,
        result,
        tenantId: user.tenantId,
        actorId: user.id,
      });

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      await audit('LOGIN', 'DENIED');
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
    }
    const passwordOk =
      user.passwordHash !== null &&
      (await verifyPassword(password, user.passwordHash));
    if (!passwordOk || user.status !== 'ACTIVE') {
      await this.registerFailure(user.id, user.failedLogins);
      await audit('LOGIN', 'FAILURE');
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
    }
    if (user.mfaEnabled) {
      await this.assertMfa(user.mfaSecret, mfaCode, audit);
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: { failedLogins: 0, lockedUntil: null },
    });
    await audit('LOGIN', 'SUCCESS');
    const payload: TokenPayload = { sub: user.id, tid: user.tenantId };
    return { accessToken: await this.jwt.signAsync(payload) };
  }

  /**
   * Perfil da sessão: usuário, papéis vigentes, permissões efetivas, escopo de
   * unidades e dados de marca da organização (usados pelo front para o tema).
   */
  async me(identity: AuthIdentity) {
    const [user, organization] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: identity.userId } }),
      this.prisma.organization.findUnique({
        where: { tenantId: identity.tenantId },
        include: { regionalConfig: true },
      }),
    ]);
    const permissions = PERMISSIONS.filter(
      (permission) => unitScopeFor(identity, permission).length !== 0,
    );
    return {
      user: {
        id: user?.id,
        name: user?.name,
        email: user?.email,
        mfaEnabled: user?.mfaEnabled,
      },
      roles: identity.grants.map((grant) => ({
        role: grant.role,
        unitId: grant.unitId,
        startsAt: grant.startsAt,
        endsAt: grant.endsAt,
        status: grant.status,
      })),
      permissions,
      supportSession: Boolean(identity.supportAccessId),
      supportMode: identity.supportMode ?? null,
      organization: this.toOrganizationSummary(organization),
    };
  }

  /**
   * Aceita o convite: valida o token (só o hash é guardado), define a senha e
   * ativa o usuário (Convidado → Ativo). O token só serve uma vez.
   */
  async acceptInvite(token: string, password: string, name?: string) {
    assertPasswordPolicy(password);
    const invite = await this.prisma.invite.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    const valid =
      invite &&
      invite.status === 'PENDING' &&
      invite.expiresAt.getTime() > Date.now() &&
      invite.user.status === 'INVITED';
    if (!valid) {
      throw new ValidationError('Convite inválido ou expirado.');
    }
    const passwordHash = await hashPassword(password);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: invite.userId },
        data: {
          passwordHash,
          status: 'ACTIVE',
          name: name?.trim() || invite.user.name,
          rowVersion: { increment: 1 },
        },
      });
      await tx.invite.update({
        where: { id: invite.id },
        data: { status: 'ACCEPTED', acceptedAt: new Date() },
      });
      await this.history.record(
        {
          tenantId: invite.tenantId,
          objectType: 'User',
          objectId: invite.userId,
          from: 'INVITED',
          to: 'ACTIVE',
          reason: 'Convite aceito',
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'INVITE_ACCEPTED',
          object: `User:${invite.userId}`,
          tenantId: invite.tenantId,
          actorId: invite.userId,
        },
        tx,
      );
    });
    return { message: 'Convite aceito. Você já pode entrar.' };
  }

  /** Lista provedores SSO e se estão configurados neste ambiente. */
  listSsoProviders(): SsoProviderInfo[] {
    return [
      {
        name: this.oidc.name,
        protocol: this.oidc.protocol,
        configured: this.oidc.isConfigured(),
      },
    ];
  }

  /** Inicia o login SSO; falha explicitamente se o provedor não estiver homologado. */
  startSso(): Promise<string> {
    return this.oidc.startLogin();
  }

  /** Conta a falha e bloqueia temporariamente ao atingir o limite. */
  private async registerFailure(
    userId: string,
    currentFailures: number,
  ): Promise<void> {
    const failures = currentFailures + 1;
    const data: { failedLogins: number; lockedUntil?: Date } = {
      failedLogins: failures,
    };
    if (failures >= MAX_FAILED_LOGINS) {
      data.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60_000);
      data.failedLogins = 0;
    }
    await this.prisma.user.update({ where: { id: userId }, data });
  }

  /** Exige e valida o código MFA no login; sem código, pede o segundo fator. */
  private async assertMfa(
    encryptedSecret: string | null,
    code: string | undefined,
    audit: (
      action: string,
      result: 'SUCCESS' | 'DENIED' | 'FAILURE',
    ) => Promise<string>,
  ): Promise<void> {
    if (!code) {
      throw new MfaRequiredError();
    }
    const valid =
      encryptedSecret !== null &&
      verifyTotp(decryptSecret(encryptedSecret), code);
    if (!valid) {
      await audit('LOGIN_MFA', 'FAILURE');
      throw new UnauthorizedError(GENERIC_LOGIN_ERROR);
    }
  }

  /** Dados de organização expostos ao front (sem nada sensível). */
  private toOrganizationSummary(
    organization: {
      id: string;
      code: string;
      legalName: string;
      tradeName: string;
      status: string;
      brandPrimaryColor: string | null;
      brandLogoUrl: string | null;
      regionalConfig: { locale: string; timezone: string; currency: string };
    } | null,
  ) {
    if (!organization) {
      return null;
    }
    return {
      id: organization.id,
      code: organization.code,
      legalName: organization.legalName,
      tradeName: organization.tradeName,
      status: organization.status,
      brandPrimaryColor: organization.brandPrimaryColor,
      brandLogoUrl: organization.brandLogoUrl,
      locale: organization.regionalConfig.locale,
      timezone: organization.regionalConfig.timezone,
      currency: organization.regionalConfig.currency,
    };
  }
}
