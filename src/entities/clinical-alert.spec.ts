import { ClinicalAlertRules } from './clinical-alert';

describe('ClinicalAlertRules', () => {
  it('aceita alerta válido e remove espaços da descrição', () => {
    expect(
      ClinicalAlertRules.validate('ALLERGY', 'HIGH', ' Dipirona '),
    ).toEqual({
      type: 'ALLERGY',
      severity: 'HIGH',
      description: 'Dipirona',
    });
  });

  it('rejeita tipo, gravidade ou descrição inválidos', () => {
    expect(() =>
      ClinicalAlertRules.validate('X', 'HIGH', 'Dipirona'),
    ).toThrow();
    expect(() =>
      ClinicalAlertRules.validate('ALLERGY', 'X', 'Dipirona'),
    ).toThrow();
    expect(() => ClinicalAlertRules.validate('ALLERGY', 'HIGH', ' ')).toThrow();
  });

  it('só alerta ativo pode ser resolvido', () => {
    expect(() => ClinicalAlertRules.assertResolvable('ACTIVE')).not.toThrow();
    expect(() => ClinicalAlertRules.assertResolvable('RESOLVED')).toThrow();
  });
});
