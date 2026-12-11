import { ValidationError } from '../common/errors/common.errors';

/**
 * CNS (Cartão Nacional de Saúde): 15 dígitos.
 * Começando em 1 ou 2 é definitivo (derivado do PIS); em 7, 8 ou 9 é provisório.
 */
export class Cns {
  /** Remove tudo que não for dígito. */
  static normalize(input: string): string {
    return String(input ?? '').replace(/\D/g, '');
  }

  /** Indica se o número tem 15 dígitos e passa na regra do tipo (definitivo ou provisório). */
  static isValid(input: string): boolean {
    const digits = Cns.normalize(input);
    if (digits.length !== 15) {
      return false;
    }
    if (digits[0] === '1' || digits[0] === '2') {
      return Cns.isValidDefinitive(digits);
    }
    if (digits[0] === '7' || digits[0] === '8' || digits[0] === '9') {
      return Cns.weightedSum(digits, 15) % 11 === 0;
    }
    return false;
  }

  /** Valida e devolve o CNS normalizado; lança erro de validação se for inválido. */
  static validate(input: string): string {
    if (!Cns.isValid(input)) {
      throw new ValidationError('CNS inválido.');
    }
    return Cns.normalize(input);
  }

  /** CNS opcional: vazio vira nulo; preenchido é validado. */
  static validateOptional(input: string | null | undefined): string | null {
    const text = String(input ?? '').trim();
    if (text.length === 0) {
      return null;
    }
    return Cns.validate(text);
  }

  /** Versão mascarada para listagens: mostra apenas os 4 últimos dígitos. */
  static mask(digits: string | null): string | null {
    if (digits === null) {
      return null;
    }
    return `***********${digits.slice(11)}`;
  }

  /** Definitivo: os 11 primeiros dígitos geram "000"/"001" + dígito verificador. */
  private static isValidDefinitive(digits: string): boolean {
    const pis = digits.slice(0, 11);
    let sum = Cns.weightedSum(pis, 15);
    let check = 11 - (sum % 11);
    if (check === 11) {
      check = 0;
    }
    if (check === 10) {
      sum += 2;
      check = 11 - (sum % 11);
      return digits.slice(11) === `001${check}`;
    }
    return digits.slice(11) === `000${check}`;
  }

  /** Soma dos dígitos multiplicados por pesos decrescentes a partir de `firstWeight`. */
  private static weightedSum(digits: string, firstWeight: number): number {
    let sum = 0;
    for (let i = 0; i < digits.length; i++) {
      sum += Number(digits[i]) * (firstWeight - i);
    }
    return sum;
  }
}
