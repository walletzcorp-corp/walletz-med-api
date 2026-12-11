import { ValidationError } from '../common/errors/common.errors';
import { BRAZILIAN_UFS } from './unit.entity';

export const COUNCIL_TYPES = [
  'CRM',
  'CRO',
  'CRP',
  'CRN',
  'COREN',
  'CREFITO',
  'CRF',
  'CREFONO',
  'CREF',
  'OUTRO',
];

// 3 a 10 dígitos, com sufixo opcional (ex.: 123456-ENF, 06/12345).
const REGISTRATION_NUMBER = /^[0-9]{3,10}([-/][0-9A-Z]{1,6})?$/;

/** Registro profissional em conselho: conselho + UF + número. */
export class CouncilRegistration {
  /**
   * Valida a combinação conselho + UF + número e devolve os valores normalizados.
   * O número precisa ter 3 a 10 dígitos (sufixo opcional) e a UF deve ser brasileira.
   */
  static validate(councilType: string, uf: string, number: string) {
    const type = String(councilType ?? '')
      .trim()
      .toUpperCase();
    if (!COUNCIL_TYPES.includes(type)) {
      throw new ValidationError('Conselho profissional inválido.');
    }
    const normalizedUf = String(uf ?? '')
      .trim()
      .toUpperCase();
    if (!BRAZILIAN_UFS.includes(normalizedUf)) {
      throw new ValidationError('UF do conselho inválida.');
    }
    const normalizedNumber = String(number ?? '')
      .trim()
      .toUpperCase();
    if (!REGISTRATION_NUMBER.test(normalizedNumber)) {
      throw new ValidationError(
        'Número de registro inválido. Use de 3 a 10 dígitos (ex.: 123456 ou 123456-ENF).',
      );
    }
    return { type, uf: normalizedUf, number: normalizedNumber };
  }
}
