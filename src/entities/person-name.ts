import { ValidationError } from '../common/errors/common.errors';

const LETTERS_ONLY = /^[\p{L}][\p{L}\s'’.-]*$/u;
const FIRST_UPPERCASE = /^\p{Lu}/u;

/** Nome de pessoa: começa com letra maiúscula e não contém números. */
export class PersonName {
  /** Valida e devolve o nome sem espaços nas pontas; rejeita dígitos e inicial minúscula. */
  static validate(input: string, label = 'Nome'): string {
    const value = String(input ?? '')
      .trim()
      .replace(/\s+/g, ' ');
    if (value.length < 2) {
      throw new ValidationError(`${label} deve ter pelo menos 2 caracteres.`);
    }
    if (/\d/.test(value)) {
      throw new ValidationError(`${label} não pode conter números.`);
    }
    if (!FIRST_UPPERCASE.test(value)) {
      throw new ValidationError(`${label} deve começar com letra maiúscula.`);
    }
    if (!LETTERS_ONLY.test(value)) {
      throw new ValidationError(`${label} contém caracteres inválidos.`);
    }
    return value;
  }
}
