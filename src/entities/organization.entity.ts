import { Cnpj } from './cnpj';
import { Phone } from './phone';
import { ConflictError, ValidationError } from '../common/errors/common.errors';

export interface ContactInput {
  contactEmail?: string | null;
  contactPhone?: string | null;
  website?: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[A-Za-z]{2,}$/;

/** Regras de negócio da organização, sem dependência de banco ou HTTP. */
export class OrganizationRules {
  /** Exige texto não vazio e devolve-o sem espaços nas pontas. */
  static requireText(value: string | undefined | null, label: string): string {
    const text = String(value ?? '').trim();
    if (text.length === 0) {
      throw new ValidationError(`${label} é obrigatório.`);
    }
    return text;
  }

  /** Valida o CNPJ pelo algoritmo oficial e devolve a forma normalizada (BR-ORG-002). */
  static normalizeCnpj(input: string): string {
    if (!Cnpj.isValid(input)) {
      throw new ValidationError('CNPJ inválido.');
    }
    return Cnpj.normalize(input);
  }

  /** Valida contato e site e devolve apenas os campos informados, normalizados. */
  static validateContact(input: ContactInput): ContactInput {
    const result: ContactInput = {};
    if (input.contactEmail !== undefined && input.contactEmail !== null) {
      result.contactEmail = OrganizationRules.validateEmail(input.contactEmail);
    }
    if (input.contactPhone !== undefined) {
      result.contactPhone = Phone.normalizeOptional(input.contactPhone);
    }
    if (input.website !== undefined) {
      result.website = OrganizationRules.validateWebsite(input.website);
    }
    return result;
  }

  /** Valida o formato de um e-mail. */
  static validateEmail(email: string): string {
    const value = email.trim().toLowerCase();
    if (!EMAIL.test(value)) {
      throw new ValidationError('E-mail inválido.');
    }
    return value;
  }

  /** Site institucional: URL http(s) válida; vazio vira nulo. */
  static validateWebsite(url: string | null): string | null {
    const text = String(url ?? '').trim();
    if (text.length === 0) {
      return null;
    }
    let parsed: URL;
    try {
      parsed = new URL(text);
    } catch {
      throw new ValidationError(
        'Site inválido. Use o formato https://www.suaclinica.com.br.',
      );
    }
    const allowed = parsed.protocol === 'https:' || parsed.protocol === 'http:';
    if (!allowed || !parsed.hostname.includes('.')) {
      throw new ValidationError(
        'Site inválido. Use o formato https://www.suaclinica.com.br.',
      );
    }
    return parsed.toString();
  }

  /** Organização encerrada não aceita nenhuma alteração (histórico permanece). */
  static assertEditable(status: string): void {
    if (status === 'CLOSED') {
      throw new ConflictError(
        'Organização encerrada não recebe novas operações.',
      );
    }
  }

  /**
   * Operações de negócio (criar unidade, convidar, etc.) exigem organização Ativa.
   * Suspensa/Rascunho/Encerrada mantêm somente consulta (BR-ORG-013).
   */
  static assertAllowsBusinessOperations(status: string): void {
    if (status !== 'ACTIVE') {
      throw new ConflictError(
        'A organização precisa estar Ativa para esta operação.',
      );
    }
  }

  /** Suspensão e encerramento exigem motivo (BR-ORG-003 / BR-ORG-013). */
  static assertReason(reason: string | undefined | null): string {
    return OrganizationRules.requireText(reason, 'Motivo');
  }
}
