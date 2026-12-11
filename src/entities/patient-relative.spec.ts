import { RelativeRules } from './patient-relative';

describe('RelativeRules', () => {
  const guardian = {
    kind: 'LEGAL_GUARDIAN',
    relationship: 'Mãe',
    name: 'Ana Souza',
    phone: '(11) 99999-8888',
    canConsent: true,
  };

  it('normaliza telefone e aplica os padrões de permissão', () => {
    const data = RelativeRules.validate(guardian);
    expect(data.phone).toBe('11999998888');
    expect(data.canConsent).toBe(true);
    expect(data.canViewRecords).toBe(false);
    expect(data.canPickUpDocuments).toBe(false);
  });

  it('rejeita tipo desconhecido e parentesco vazio', () => {
    expect(() => RelativeRules.validate({ ...guardian, kind: 'X' })).toThrow();
    expect(() =>
      RelativeRules.validate({ ...guardian, relationship: ' ' }),
    ).toThrow('Parentesco');
  });

  it('contato de emergência exige telefone', () => {
    const emergency = {
      ...guardian,
      kind: 'EMERGENCY_CONTACT',
      canConsent: false,
    };
    expect(() => RelativeRules.validate({ ...emergency, phone: '' })).toThrow(
      'telefone',
    );
    expect(() => RelativeRules.validate(emergency)).not.toThrow();
  });

  it('só o responsável legal pode consentir', () => {
    expect(() =>
      RelativeRules.validate({ ...guardian, kind: 'COMPANION' }),
    ).toThrow('responsável legal');
  });

  it('valida CPF quando informado', () => {
    expect(() => RelativeRules.validate({ ...guardian, cpf: '123' })).toThrow(
      'CPF',
    );
    expect(
      RelativeRules.validate({ ...guardian, cpf: '529.982.247-25' }).cpf,
    ).toBe('52998224725');
  });

  it('menor sem responsável legal ativo é bloqueado; adulto não exige', () => {
    expect(() => RelativeRules.assertMinorHasGuardian(true, 0)).toThrow();
    expect(() => RelativeRules.assertMinorHasGuardian(true, 1)).not.toThrow();
    expect(() => RelativeRules.assertMinorHasGuardian(false, 0)).not.toThrow();
  });
});
