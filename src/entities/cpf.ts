import { ValidationError } from '../common/errors/common.errors';

/** CPF: guardado só com os 11 dígitos, sem máscara. */
export class Cpf {
  /** Remove tudo que não for dígito (máscara, espaços). */
  static normalize(input: string): string {
    return String(input ?? '').replace(/\D/g, '');
  }

  /** Indica se o CPF tem 11 dígitos, não é sequência repetida e os dígitos verificadores batem. */
  static isValid(input: string): boolean {
    const digits = Cpf.normalize(input);
    if (digits.length !== 11) {
      return false;
    }
    if (digits.split('').every((char) => char === digits[0])) {
      return false;
    }
    const first = Cpf.checkDigit(digits.slice(0, 9), 10);
    const second = Cpf.checkDigit(digits.slice(0, 9) + first, 11);
    return digits.slice(9) === `${first}${second}`;
  }

  /** Valida e devolve o CPF normalizado; lança erro de validação se for inválido. */
  static validate(input: string): string {
    if (!Cpf.isValid(input)) {
      throw new ValidationError('CPF inválido.');
    }
    return Cpf.normalize(input);
  }

  /** CPF opcional: vazio vira nulo; preenchido é validado. */
  static validateOptional(input: string | null | undefined): string | null {
    const text = String(input ?? '').trim();
    if (text.length === 0) {
      return null;
    }
    return Cpf.validate(text);
  }

  /** Formata como 000.000.000-00. */
  static format(digits: string): string {
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
  }

  /** Versão mascarada para listagens (minimização de dados): ***.456.789-**. */
  static mask(digits: string | null): string | null {
    if (digits === null) {
      return null;
    }
    return `***.${digits.slice(3, 6)}.${digits.slice(6, 9)}-**`;
  }

  /** Dígito verificador: soma ponderada (peso inicial decrescente) módulo 11. */
  private static checkDigit(base: string, firstWeight: number): number {
    let sum = 0;
    for (let i = 0; i < base.length; i++) {
      sum += Number(base[i]) * (firstWeight - i);
    }
    const remainder = (sum * 10) % 11;
    if (remainder === 10) {
      return 0;
    }
    return remainder;
  }
}
