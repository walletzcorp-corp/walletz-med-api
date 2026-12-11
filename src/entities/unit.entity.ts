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

/** Fusos horários oferecidos para unidades brasileiras. */
export const BRAZILIAN_TIMEZONES = [
  'America/Sao_Paulo',
  'America/Manaus',
  'America/Cuiaba',
  'America/Belem',
  'America/Fortaleza',
  'America/Recife',
  'America/Bahia',
  'America/Campo_Grande',
  'America/Porto_Velho',
  'America/Boa_Vista',
  'America/Rio_Branco',
  'America/Noronha',
];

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

  /** Valida o fuso horário contra a lista de fusos brasileiros oferecida na tela. */
  static validateTimezone(timezone: string): string {
    const value = String(timezone ?? '').trim();
    if (!BRAZILIAN_TIMEZONES.includes(value)) {
      throw new ValidationError('Fuso horário inválido.');
    }
    return value;
  }

  /**
   * Lista as pendências que impedem a ativação (BR-ORG-006).
   * Endereço, município, UF, responsável, telefone e fuso são opcionais; só nome e código
   * (gerado pelo sistema) são exigidos. Retorna lista vazia quando a unidade está pronta.
   */
  static activationPending(unit: UnitFields): string[] {
    const pending: string[] = [];
    const required: Array<[keyof UnitFields, string]> = [
      ['name', 'nome'],
      ['unitCode', 'código'],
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

  /** O código é gerado pelo sistema e nunca pode ser alterado. */
  static assertCodeImmutable(): never {
    throw new ConflictError(
      'O código da unidade é gerado pelo sistema e não pode ser alterado.',
    );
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
