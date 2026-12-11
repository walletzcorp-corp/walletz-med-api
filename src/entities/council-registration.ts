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

/** Formato aceito para o número de registro de cada conselho, com um exemplo para a mensagem. */
interface NumberRule {
  pattern: RegExp;
  example: string;
}

// Região (2 dígitos) opcional antes do número, como no CRP (06/12345) e no CREFONO (2-12345).
const REGION_PREFIX = '([0-9]{1,2}[-/])?';

/**
 * Regras por conselho. São intencionalmente tolerantes (aceitam os formatos usados no dia a dia)
 * mas barram letras soltas, números curtos demais e formatos de outro conselho.
 */
export const NUMBER_RULES: Record<string, NumberRule> = {
  CRM: { pattern: /^[0-9]{3,7}$/, example: '123456' },
  CRO: { pattern: /^[0-9]{3,6}$/, example: '12345' },
  CRF: { pattern: /^[0-9]{3,6}$/, example: '12345' },
  CRN: {
    pattern: new RegExp(`^${REGION_PREFIX}[0-9]{3,6}$`),
    example: '12345',
  },
  CRP: {
    pattern: new RegExp(`^${REGION_PREFIX}[0-9]{3,6}$`),
    example: '06/12345',
  },
  CREFONO: {
    pattern: new RegExp(`^${REGION_PREFIX}[0-9]{3,6}$`),
    example: '2-12345',
  },
  COREN: {
    pattern: /^[0-9]{3,7}(-(ENF|TEC|AUX|OBS|PAR))?$/,
    example: '123456-ENF',
  },
  CREFITO: {
    pattern: /^[0-9]{3,7}(-(F|TO|FTO))?$/,
    example: '123456-F',
  },
  CREF: {
    pattern: /^[0-9]{4,7}(-[A-Z])?(\/[A-Z]{2})?$/,
    example: '012345-G/SP',
  },
  OUTRO: { pattern: /^[0-9]{3,10}([-/][0-9A-Z]{1,6})?$/, example: '123456' },
};

/** Registro profissional em conselho: conselho + UF + número. */
export class CouncilRegistration {
  /**
   * Valida a combinação conselho + UF + número e devolve os valores normalizados.
   * A UF deve ser brasileira e o número precisa seguir o formato do conselho informado.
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
    const rule = NUMBER_RULES[type];
    if (!rule.pattern.test(normalizedNumber)) {
      throw new ValidationError(
        `Número de registro inválido para ${type}. Exemplo: ${rule.example}.`,
      );
    }
    return { type, uf: normalizedUf, number: normalizedNumber };
  }
}
