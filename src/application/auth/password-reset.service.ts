import { Injectable } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { ValidationError } from '../../common/errors/common.errors';
import {
  assertPasswordPolicy,
  hashPassword,
} from '../../common/security/password';
import { sha256 } from '../../common/security/crypto';
import { AuditService } from '../shared/audit.service';
import { Mailer } from '../shared/mailer';

const TOKEN_TTL_MINUTES = 60;
const MIN_INTERVAL_SECONDS = 60;
const GENERIC_MESSAGE =
  'Se o e-mail estiver cadastrado, enviaremos as instruções para redefinir a senha.';

/** Recuperação de senha: token aleatório de uso único, guardado somente como hash. */
@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly mailer: Mailer,
  ) {}

  /**
   * Solicita a redefinição. A resposta é sempre a mesma (não revela se o e-mail existe).
   * Só usuários ativos recebem o link; pedidos repetidos em menos de 1 minuto são ignorados.
   */
  async request(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    if (user && user.status === 'ACTIVE') {
      await this.issueToken(user);
    }
    return { message: GENERIC_MESSAGE };
  }

  /** Define a nova senha com o token recebido; o token vale uma única vez e por 1 hora. */
  async reset(token: string, password: string) {
    assertPasswordPolicy(password);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash: sha256(token) },
      include: { user: true },
    });
    const valid =
      record &&
      record.usedAt === null &&
      record.expiresAt.getTime() > Date.now() &&
      record.user.status === 'ACTIVE';
    if (!valid) {
      throw new ValidationError('Link de redefinição inválido ou expirado.');
    }
    const passwordHash = await hashPassword(password);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          failedLogins: 0,
          lockedUntil: null,
          tokensValidAfter: now,
          rowVersion: { increment: 1 },
        },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      await this.audit.record(
        {
          action: 'PASSWORD_RESET_COMPLETED',
          object: `User:${record.userId}`,
          tenantId: record.tenantId,
          actorId: record.userId,
        },
        tx,
      );
    });
    return { message: 'Senha redefinida. Você já pode entrar.' };
  }

  /** Gera o token, grava o hash e envia o link pelo adaptador de e-mail. */
  private async issueToken(user: {
    id: string;
    tenantId: string;
    email: string;
    name: string;
  }): Promise<void> {
    const recent = await this.prisma.passwordResetToken.count({
      where: {
        userId: user.id,
        createdAt: { gt: new Date(Date.now() - MIN_INTERVAL_SECONDS * 1000) },
      },
    });
    if (recent > 0) {
      return;
    }
    const token = randomBytes(32).toString('base64url');
    await this.prisma.$transaction(async (tx) => {
      await tx.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.passwordResetToken.create({
        data: {
          tenantId: user.tenantId,
          userId: user.id,
          tokenHash: sha256(token),
          expiresAt: new Date(Date.now() + TOKEN_TTL_MINUTES * 60_000),
        },
      });
      await this.audit.record(
        {
          action: 'PASSWORD_RESET_REQUESTED',
          object: `User:${user.id}`,
          tenantId: user.tenantId,
          actorId: user.id,
        },
        tx,
      );
    });
    await this.mailer.send({
      to: user.email,
      subject: 'Redefinição de senha - Walletz Med',
      text: this.buildMessage(user.name, token),
    });
  }

  /** Texto do e-mail com o link de redefinição (válido por 1 hora). */
  private buildMessage(name: string, token: string): string {
    const base = process.env.APP_URL ?? 'http://localhost:5173';
    const link = `${base}/#/reset-password?token=${encodeURIComponent(token)}`;
    return [
      `Olá, ${name}.`,
      '',
      `Para redefinir sua senha acesse o link abaixo (válido por ${TOKEN_TTL_MINUTES} minutos):`,
      link,
      '',
      'Se você não pediu esta alteração, ignore este e-mail.',
    ].join('\n');
  }
}
