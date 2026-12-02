import { Cnpj } from './cnpj';
import { ConflictError, ValidationError } from '../common/errors/common.errors';

export interface BrandingInput {
  contactEmail?: string | null;
  contactPhone?: string | null;
  brandPrimaryColor?: string | null;
  brandLogoUrl?: string | null;
  customDomain?: string | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;
const HOSTNAME =
  /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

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

  /** Valida os campos de marca/contato e devolve apenas os informados, normalizados. */
  static validateBranding(input: BrandingInput): BrandingInput {
    const result: BrandingInput = {};
    if (input.contactEmail !== undefined && input.contactEmail !== null) {
      result.contactEmail = OrganizationRules.validateEmail(input.contactEmail);
    }
    if (input.contactPhone !== undefined) {
      result.contactPhone = input.contactPhone;
    }
    if (
      input.brandPrimaryColor !== undefined &&
      input.brandPrimaryColor !== null
    ) {
      result.brandPrimaryColor = OrganizationRules.validateColor(
        input.brandPrimaryColor,
      );
    }
    if (input.brandLogoUrl !== undefined && input.brandLogoUrl !== null) {
      result.brandLogoUrl = OrganizationRules.validateHttpsUrl(
        input.brandLogoUrl,
      );
    }
    if (input.customDomain !== undefined && input.customDomain !== null) {
      result.customDomain = OrganizationRules.validateDomain(
        input.customDomain,
      );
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

  /** Valida uma cor hexadecimal #RRGGBB. */
  static validateColor(color: string): string {
    if (!HEX_COLOR.test(color)) {
      throw new ValidationError('Cor da marca deve estar no formato #RRGGBB.');
    }
    return color.toUpperCase();
  }

  /** Aceita somente URLs https para o logotipo (evita conteúdo misto e esquemas perigosos). */
  static validateHttpsUrl(url: string): string {
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new ValidationError('URL do logotipo inválida.');
    }
    if (parsed.protocol !== 'https:') {
      throw new ValidationError('URL do logotipo deve usar https.');
    }
    return parsed.toString();
  }

  /** Valida um nome de domínio (sem protocolo, porta ou caminho). */
  static validateDomain(domain: string): string {
    const value = domain.trim().toLowerCase();
    if (!HOSTNAME.test(value)) {
      throw new ValidationError(
        'Domínio inválido. Use o formato app.suaclinica.com.br.',
      );
    }
    return value;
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
