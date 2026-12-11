import * as bcrypt from 'bcryptjs';
import { ValidationError } from '../errors/common.errors';

const COST = Number(process.env.BCRYPT_COST ?? 11);

/** Política mínima: 10+ caracteres com letra e número. */
export function assertPasswordPolicy(password: string): void {
  const value = String(password ?? '');
  const valid =
    value.length >= 10 && /[A-Za-z]/.test(value) && /\d/.test(value);
  if (!valid) {
    throw new ValidationError(
      'A senha deve ter ao menos 10 caracteres, com letras e números.',
    );
  }
}

/** Gera o hash bcrypt da senha. */
export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

/** Compara a senha informada com o hash guardado. */
export function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
