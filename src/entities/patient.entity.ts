import { ConflictError, ValidationError } from '../common/errors/common.errors';
import { BRAZILIAN_UFS } from './unit.entity';

export const SEX_VALUES = ['FEMALE', 'MALE', 'OTHER'];
export const ADULT_AGE = 18;
const MAX_AGE = 130;
const NAME_CHARS = /^[\p{L}][\p{L}\s'’.-]*$/u;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}/;

export interface AddressInput {
  zipCode?: string | null;
  street?: string | null;
  streetNumber?: string | null;
  complement?: string | null;
  district?: string | null;
  city?: string | null;
  state?: string | null;
}

/** Regras de negócio do paciente, sem dependência de banco ou HTTP. */
export class PatientRules {
  /** Nome do paciente: sem números, só letras e símbolos comuns de nome. Não exige inicial maiúscula. */
  static validateName(input: string, label = 'Nome'): string {
    const value = String(input ?? '')
      .trim()
      .replace(/\s+/g, ' ');
    if (value.length < 2) {
      throw new ValidationError(`${label} deve ter pelo menos 2 caracteres.`);
    }
    if (!NAME_CHARS.test(value)) {
      throw new ValidationError(`${label} contém caracteres inválidos.`);
    }
    return value;
  }

  /** Nome social opcional: vazio vira nulo; preenchido segue as regras de nome. */
  static validateSocialName(input: string | null | undefined): string | null {
    const text = String(input ?? '').trim();
    if (text.length === 0) {
      return null;
    }
    return PatientRules.validateName(text, 'Nome social');
  }

  /**
   * Chave de busca: minúsculas, sem acentos e com espaços simples.
   * Serve para achar "José" digitando "jose" e para comparar duplicidades.
   */
  static searchKey(name: string): string {
    return String(name ?? '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ');
  }

  /** Data de nascimento (AAAA-MM-DD): válida, não futura e dentro de uma idade plausível. */
  static validateBirthDate(input: string, now: Date = new Date()): Date {
    const text = String(input ?? '').trim();
    if (!DATE_ONLY.test(text)) {
      throw new ValidationError('Data de nascimento inválida. Use AAAA-MM-DD.');
    }
    const date = new Date(`${text.slice(0, 10)}T00:00:00.000Z`);
    const isRealDay =
      !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === text.slice(0, 10);
    if (!isRealDay) {
      throw new ValidationError('Data de nascimento inválida.');
    }
    if (date.getTime() > now.getTime()) {
      throw new ValidationError('Data de nascimento não pode ser futura.');
    }
    if (PatientRules.ageOn(date, now) > MAX_AGE) {
      throw new ValidationError('Data de nascimento fora do intervalo aceito.');
    }
    return date;
  }

  /** Idade em anos completos na data informada. */
  static ageOn(birthDate: Date, now: Date = new Date()): number {
    let age = now.getUTCFullYear() - birthDate.getUTCFullYear();
    const monthDiff = now.getUTCMonth() - birthDate.getUTCMonth();
    const dayDiff = now.getUTCDate() - birthDate.getUTCDate();
    if (monthDiff < 0 || (monthDiff === 0 && dayDiff < 0)) {
      age -= 1;
    }
    return age;
  }

  /** Menor de 18 anos: exige responsável legal. */
  static isMinor(birthDate: Date, now: Date = new Date()): boolean {
    return PatientRules.ageOn(birthDate, now) < ADULT_AGE;
  }

  /** Sexo opcional: vazio vira nulo; preenchido precisa ser um valor conhecido. */
  static validateSex(input: string | null | undefined): string | null {
    const text = String(input ?? '')
      .trim()
      .toUpperCase();
    if (text.length === 0) {
      return null;
    }
    if (!SEX_VALUES.includes(text)) {
      throw new ValidationError('Sexo inválido.');
    }
    return text;
  }

  /** Endereço opcional: CEP com 8 dígitos e UF brasileira quando informados. */
  static validateAddress(input: AddressInput): AddressInput {
    const result: AddressInput = {};
    if (input.zipCode !== undefined) {
      result.zipCode = PatientRules.zipCodeOrNull(input.zipCode);
    }
    if (input.state !== undefined) {
      result.state = PatientRules.stateOrNull(input.state);
    }
    const textFields = [
      'street',
      'streetNumber',
      'complement',
      'district',
      'city',
    ] as const;
    for (const field of textFields) {
      if (input[field] !== undefined) {
        result[field] = PatientRules.textOrNull(input[field]);
      }
    }
    return result;
  }

  /** Paciente inativo só pode ser consultado ou reativado. */
  static assertActive(status: string): void {
    if (status !== 'ACTIVE') {
      throw new ConflictError('Paciente inativo não aceita esta operação.');
    }
  }

  /** CEP: só dígitos, 8 posições; vazio vira nulo. */
  private static zipCodeOrNull(input: string | null): string | null {
    const digits = String(input ?? '').replace(/\D/g, '');
    if (digits.length === 0) {
      return null;
    }
    if (digits.length !== 8) {
      throw new ValidationError('CEP inválido. Informe 8 dígitos.');
    }
    return digits;
  }

  /** UF brasileira em maiúsculas; vazio vira nulo. */
  private static stateOrNull(input: string | null): string | null {
    const text = String(input ?? '')
      .trim()
      .toUpperCase();
    if (text.length === 0) {
      return null;
    }
    if (!BRAZILIAN_UFS.includes(text)) {
      throw new ValidationError('UF inválida.');
    }
    return text;
  }

  /** Texto livre sem espaços nas pontas; vazio vira nulo. */
  private static textOrNull(input: string | null | undefined): string | null {
    const text = String(input ?? '').trim();
    if (text.length === 0) {
      return null;
    }
    return text;
  }
}
