import { ValidationError } from '../common/errors/common.errors';

/** Telefone brasileiro: guarda só dígitos (DDD + número) e formata para exibição. */
export class Phone {
  /**
   * Valida e normaliza um telefone brasileiro (10 ou 11 dígitos com DDD).
   * Aceita máscara, espaços e o prefixo +55; devolve somente os dígitos.
   */
  static normalize(input: string): string {
    let digits = String(input ?? '').replace(/\D/g, '');
    if (digits.length > 11 && digits.startsWith('55')) {
      digits = digits.slice(2);
    }
    const validLength = digits.length === 10 || digits.length === 11;
    const validArea = /^[1-9][1-9]/.test(digits);
    const validMobile = digits.length === 10 || digits[2] === '9';
    if (!validLength || !validArea || !validMobile) {
      throw new ValidationError(
        'Telefone inválido. Use (00) 0000-0000 ou (00) 00000-0000.',
      );
    }
    return digits;
  }

  /** Telefone opcional: vazio vira nulo; preenchido é validado e normalizado. */
  static normalizeOptional(input: string | null | undefined): string | null {
    const text = String(input ?? '').trim();
    if (text.length === 0) {
      return null;
    }
    return Phone.normalize(text);
  }

  /** Formata os dígitos como (00) 0000-0000 ou (00) 00000-0000. */
  static format(digits: string): string {
    const area = digits.slice(0, 2);
    const rest = digits.slice(2);
    const splitAt = rest.length - 4;
    return `(${area}) ${rest.slice(0, splitAt)}-${rest.slice(splitAt)}`;
  }
}
