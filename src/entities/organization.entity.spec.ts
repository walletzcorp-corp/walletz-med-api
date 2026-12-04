import { OrganizationRules } from './organization.entity';

describe('OrganizationRules', () => {
  it('normaliza CNPJ numérico com máscara e alfanumérico em minúsculas', () => {
    expect(OrganizationRules.normalizeCnpj('11.222.333/0001-81')).toBe(
      '11222333000181',
    );
    expect(OrganizationRules.normalizeCnpj('12.abc.345/01de-35')).toBe(
      '12ABC34501DE35',
    );
  });

  it('rejeita CNPJ inválido', () => {
    expect(() => OrganizationRules.normalizeCnpj('11222333000182')).toThrow(
      'CNPJ inválido.',
    );
  });

  it('exige textos obrigatórios', () => {
    expect(OrganizationRules.requireText('  Clínica  ', 'Razão social')).toBe(
      'Clínica',
    );
    expect(() => OrganizationRules.requireText('   ', 'Razão social')).toThrow(
      'Razão social é obrigatório.',
    );
  });

  it('valida contato: e-mail estrito, telefone BR e site http(s)', () => {
    const ok = OrganizationRules.validateContact({
      contactEmail: 'ADMIN@clinica.test',
      contactPhone: '(11) 98888-7777',
      website: 'https://www.clinica.com.br',
    });
    expect(ok.contactEmail).toBe('admin@clinica.test');
    expect(() =>
      OrganizationRules.validateContact({ contactEmail: 'sem-arroba' }),
    ).toThrow();
    expect(() =>
      OrganizationRules.validateContact({ website: 'javascript:alert(1)' }),
    ).toThrow();
    expect(() =>
      OrganizationRules.validateContact({ website: 'ftp://x.com' }),
    ).toThrow();
  });

  it('só organização Ativa aceita operações de negócio; encerrada não edita', () => {
    expect(() =>
      OrganizationRules.assertAllowsBusinessOperations('ACTIVE'),
    ).not.toThrow();
    for (const status of ['DRAFT', 'VALIDATING', 'SUSPENDED', 'CLOSED']) {
      expect(() =>
        OrganizationRules.assertAllowsBusinessOperations(status),
      ).toThrow();
    }
    expect(() => OrganizationRules.assertEditable('CLOSED')).toThrow();
    expect(() => OrganizationRules.assertEditable('SUSPENDED')).not.toThrow();
  });

  it('exige motivo para mudança de estado', () => {
    expect(() => OrganizationRules.assertReason('')).toThrow(
      'Motivo é obrigatório.',
    );
    expect(OrganizationRules.assertReason(' fraude ')).toBe('fraude');
  });
});
