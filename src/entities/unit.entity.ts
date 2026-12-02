import { ConflictError, ValidationError } from '../common/errors/common.errors';

export const BRAZILIAN_UFS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];

const UNIT_CODE = /^[A-Z0-9][A-Z0-9_-]{1,19}$/;

export interface UnitFields {
  unitCode: string;
  name?: string | null;
  address?: string | null;
  municipality?: string | null;
  uf?: string | null;
  timezone?: string | null;
  responsibleName?: string | null;
}

/** Regras de negócio da unidade, sem dependência de banco ou HTTP. */
export class UnitRules {
  /** Normaliza o código (maiúsculo, sem espaços) e valida o formato. */
  static normalizeCode(code: string): string {
    const value = String(code ?? '')
      .trim()
      .toUpperCase();
    if (!UNIT_CODE.test(value)) {
      throw new ValidationError(
        'Código da unidade deve ter 2 a 20 caracteres (letras, números, - ou _).',
      );
    }
    return value;
  }

  /** Valida UF brasileira e devolve em maiúsculas. */
  static normalizeUf(uf: string): string {
    const value = String(uf ?? '')
      .trim()
      .toUpperCase();
    if (!BRAZILIAN_UFS.includes(value)) {
      throw new ValidationError('UF inválida.');
    }
    return value;
  }

  /** Valida o fuso horário contra a lista IANA suportada pelo runtime. */
  static validateTimezone(timezone: string): string {
    const supported = Intl.supportedValuesOf('timeZone');
    const value = String(timezone ?? '').trim();
    if (!supported.includes(value) && value !== 'UTC') {
      throw new ValidationError('Fuso horário inválido.');
    }
    return value;
  }

  /**
   * Lista as pendências que impedem a ativação (BR-ORG-006).
   * Retorna lista vazia quando a unidade está pronta.
   */
  static activationPending(unit: UnitFields): string[] {
    const pending: string[] = [];
    const required: Array<[keyof UnitFields, string]> = [
      ['name', 'nome'],
      ['unitCode', 'código'],
      ['address', 'endereço'],
      ['municipality', 'município'],
      ['uf', 'UF'],
      ['responsibleName', 'responsável'],
    ];
    for (const [field, label] of required) {
      const value = unit[field];
      if (
        value === null ||
        value === undefined ||
        String(value).trim() === ''
      ) {
        pending.push(label);
      }
    }
    return pending;
  }

  /** O código fica estável depois de a unidade deixar de ser rascunho (BR-ORG-005). */
  static assertCodeChangeAllowed(status: string): void {
    if (status !== 'RASCUNHO') {
      throw new ConflictError(
        'O código da unidade não pode ser alterado após a ativação.',
      );
    }
  }

  /** Unidade bloqueada ou inativa não recebe novas operações, só consulta (BR-ORG-004). */
  static assertAllowsOperations(status: string): void {
    if (status === 'BLOQUEADA' || status === 'INATIVA') {
      throw new ConflictError(
        'Unidade bloqueada ou inativa não recebe novas operações.',
      );
    }
  }
}
