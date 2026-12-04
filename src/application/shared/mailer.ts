import { Injectable, Logger } from '@nestjs/common';
import { createTransport } from 'nodemailer';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Porta de envio de e-mail: o restante do sistema não conhece o provedor. */
export abstract class Mailer {
  /** Envia (ou registra, em ambiente local) uma mensagem. */
  abstract send(message: MailMessage): Promise<void>;
}

/**
 * Sem SMTP configurado: não envia nada. Guarda as mensagens em memória (útil em testes) e,
 * fora de produção, mostra a mensagem no console para o desenvolvedor copiar o link.
 */
@Injectable()
export class LocalLogMailer extends Mailer {
  private readonly logger = new Logger('E-MAIL LOCAL');
  readonly sent: MailMessage[] = [];

  /** Registra a mensagem localmente; nunca chega à caixa de entrada de ninguém. */
  async send(message: MailMessage): Promise<void> {
    this.sent.push(message);
    if (process.env.NODE_ENV !== 'production') {
      this.logger.warn(
        `SMTP não configurado. Mensagem para ${message.to}: ${message.subject}\n${message.text}`,
      );
    }
  }
}

/** Envio real via SMTP (variáveis SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM). */
@Injectable()
export class SmtpMailer extends Mailer {
  private readonly transport = createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: this.credentials(),
  });

  /** Monta as credenciais somente quando usuário e senha foram informados. */
  private credentials() {
    if (!process.env.SMTP_USER) {
      return undefined;
    }
    return { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD };
  }

  /** Envia a mensagem pelo servidor SMTP configurado. */
  async send(message: MailMessage): Promise<void> {
    await this.transport.sendMail({
      from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  }
}

/** Escolhe o adaptador: SMTP quando SMTP_HOST existe; senão o registro local. */
export function selectMailer(): Mailer {
  if (process.env.SMTP_HOST) {
    return new SmtpMailer();
  }
  return new LocalLogMailer();
}
