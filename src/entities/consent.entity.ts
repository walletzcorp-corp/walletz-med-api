import { ConflictError, ValidationError } from '../common/errors/common.errors';

export const CONSENT_PURPOSES = [
  'MARKETING',
  'DATA_SHARING',
  'TELEMEDICINE',
  'IMAGE_USE',
  'RESEARCH',
];
export const CONSENT_CHANNELS = ['WHATSAPP', 'SMS', 'EMAIL', 'PHONE', 'PORTAL'];

/** Comunicação assistencial (cuidado) ou comercial (marketing) — finalidades separadas (RN-003). */
export type ContactKind = 'CARE' | 'MARKETING';

export interface ConsentRecord {
  purpose: string;
  channel: string;
  status: string;
  validUntil: Date | null;
}

export interface ContactDecision {
  allowed: boolean;
  reason: string;
}

/** Regras de consentimento por finalidade, canal, versão e validade (RF-PAC-008). */
export class ConsentRules {
  /** Finalidade precisa ser uma das conhecidas. */
  static validatePurpose(input: string): string {
    if (!CONSENT_PURPOSES.includes(input)) {
      throw new ValidationError('Finalidade de consentimento inválida.');
    }
    return input;
  }

  /** Canal precisa ser um dos conhecidos. */
  static validateChannel(input: string): string {
    if (!CONSENT_CHANNELS.includes(input)) {
      throw new ValidationError('Canal de consentimento inválido.');
    }
    return input;
  }

  /** Versão do termo apresentada ao titular (obrigatória, para provar o que foi aceito). */
  static validateTermVersion(input: string): string {
    const text = String(input ?? '').trim();
    if (text.length === 0) {
      throw new ValidationError('Versão do termo é obrigatória.');
    }
    return text;
  }

  /** Validade opcional: se informada, precisa ser uma data futura. */
  static validateValidUntil(
    input: string | undefined | null,
    now: Date = new Date(),
  ): Date | null {
    if (!input) {
      return null;
    }
    const date = new Date(input);
    if (Number.isNaN(date.getTime()) || date.getTime() <= now.getTime()) {
      throw new ValidationError('A validade do consentimento deve ser futura.');
    }
    return date;
  }

  /** Consentimento vale se foi concedido, não foi revogado/substituído e não venceu. */
  static isEffective(consent: ConsentRecord, now: Date = new Date()): boolean {
    if (consent.status !== 'GRANTED') {
      return false;
    }
    if (consent.validUntil === null) {
      return true;
    }
    return consent.validUntil.getTime() > now.getTime();
  }

  /** Existe consentimento válido para a finalidade e o canal? */
  static hasValidConsent(
    consents: ConsentRecord[],
    purpose: string,
    channel: string,
    now: Date = new Date(),
  ): boolean {
    return consents.some(
      (consent) =>
        consent.purpose === purpose &&
        consent.channel === channel &&
        ConsentRules.isEffective(consent, now),
    );
  }

  /** Só consentimento ainda não revogado pode ser revogado. */
  static assertRevocable(status: string): void {
    if (status !== 'GRANTED') {
      throw new ConflictError('Este consentimento não está mais ativo.');
    }
  }

  /**
   * Paciente menor de idade só consente por meio do responsável legal
   * autorizado a consentir. Adulto consente por si.
   */
  static assertGrantedByAuthorized(
    isMinor: boolean,
    guardian: { kind: string; canConsent: boolean; active: boolean } | null,
  ): void {
    if (!isMinor) {
      return;
    }
    const authorized =
      guardian !== null &&
      guardian.active &&
      guardian.kind === 'LEGAL_GUARDIAN' &&
      guardian.canConsent;
    if (!authorized) {
      throw new ValidationError(
        'Paciente menor de idade: informe o responsável legal autorizado a consentir.',
      );
    }
  }
}

/** Decide se a comunicação pode ser enviada (RF-PAC-011 e RN-003). */
export class ContactPolicy {
  /**
   * Comunicação assistencial nunca depende do consentimento de marketing.
   * Marketing só é permitido com consentimento válido para o canal (opt-in).
   */
  static decide(
    kind: ContactKind,
    channel: string,
    consents: ConsentRecord[],
    now: Date = new Date(),
  ): ContactDecision {
    if (kind === 'CARE') {
      return { allowed: true, reason: 'Comunicação assistencial permitida.' };
    }
    if (ConsentRules.hasValidConsent(consents, 'MARKETING', channel, now)) {
      return { allowed: true, reason: 'Consentimento de marketing válido.' };
    }
    return {
      allowed: false,
      reason: 'Sem consentimento de marketing válido para este canal.',
    };
  }
}
