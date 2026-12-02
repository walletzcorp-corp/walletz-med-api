import { UnitRules } from './unit.entity';

describe('UnitRules', () => {
  it('normaliza e valida o código', () => {
    expect(UnitRules.normalizeCode(' mat-01 ')).toBe('MAT-01');
    expect(() => UnitRules.normalizeCode('a')).toThrow();
    expect(() => UnitRules.normalizeCode('com espaço')).toThrow();
  });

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

  it('lista as pendências de ativação sem ativar parcialmente', () => {
    const pending = UnitRules.activationPending({
      unitCode: 'MAT',
      name: 'Matriz',
    });
    expect(pending).toEqual(['endereço', 'município', 'UF', 'responsável']);
    const complete = UnitRules.activationPending({
      unitCode: 'MAT',
      name: 'Matriz',
      address: 'Rua A, 1',
      municipality: 'São Paulo',
      uf: 'SP',
      responsibleName: 'Dra. Teste',
    });
    expect(complete).toEqual([]);
  });

  it('código é imutável após sair de rascunho', () => {
    expect(() => UnitRules.assertCodeChangeAllowed('RASCUNHO')).not.toThrow();
    expect(() => UnitRules.assertCodeChangeAllowed('ATIVA')).toThrow();
  });

  it('unidade bloqueada ou inativa não recebe operações', () => {
    expect(() => UnitRules.assertAllowsOperations('ATIVA')).not.toThrow();
    expect(() => UnitRules.assertAllowsOperations('BLOQUEADA')).toThrow();
    expect(() => UnitRules.assertAllowsOperations('INATIVA')).toThrow();
  });
});
