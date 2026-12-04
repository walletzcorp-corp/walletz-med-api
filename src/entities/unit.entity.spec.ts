import { BRAZILIAN_TIMEZONES, UnitRules } from './unit.entity';

describe('UnitRules', () => {
  it('valida UF e fuso horário', () => {
    expect(UnitRules.normalizeUf('sp')).toBe('SP');
    expect(() => UnitRules.normalizeUf('XX')).toThrow('UF inválida.');
    expect(UnitRules.validateTimezone('America/Sao_Paulo')).toBe(
      'America/Sao_Paulo',
    );
    expect(() => UnitRules.validateTimezone('Mars/Olympus')).toThrow(
      'Fuso horário inválido.',
    );
  });

  it('ativação exige apenas nome e código; demais campos são opcionais', () => {
    expect(
      UnitRules.activationPending({ unitCode: 'UN-0001', name: 'Matriz' }),
    ).toEqual([]);
    expect(
      UnitRules.activationPending({ unitCode: '', name: '' }).length,
    ).toBeGreaterThan(0);
  });

  it('aceita exatamente 12 fusos brasileiros', () => {
    expect(BRAZILIAN_TIMEZONES).toHaveLength(12);
  });

  it('código é imutável', () => {
    expect(() => UnitRules.assertCodeImmutable()).toThrow();
  });

  it('unidade bloqueada ou inativa não recebe operações', () => {
    expect(() => UnitRules.assertAllowsOperations('ATIVA')).not.toThrow();
    expect(() => UnitRules.assertAllowsOperations('BLOQUEADA')).toThrow();
    expect(() => UnitRules.assertAllowsOperations('INATIVA')).toThrow();
  });
});
