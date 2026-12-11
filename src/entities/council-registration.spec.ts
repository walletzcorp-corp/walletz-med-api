import { CouncilRegistration, NUMBER_RULES } from './council-registration';

describe('CouncilRegistration', () => {
  it('aceita conselho, UF e número válidos', () => {
    expect(() =>
      CouncilRegistration.validate('CRM', 'SP', '123456'),
    ).not.toThrow();
  });

  it('rejeita UF inválida, número vazio ou não numérico', () => {
    expect(() => CouncilRegistration.validate('CRM', 'XX', '123456')).toThrow();
    expect(() => CouncilRegistration.validate('CRM', 'SP', '')).toThrow();
    expect(() => CouncilRegistration.validate('CRM', 'SP', 'abc')).toThrow();
  });

  it('o exemplo de cada conselho é aceito pela própria regra', () => {
    for (const [type, rule] of Object.entries(NUMBER_RULES)) {
      expect(() =>
        CouncilRegistration.validate(type, 'SP', rule.example),
      ).not.toThrow();
    }
  });

  it('aplica o formato de cada conselho', () => {
    const accepts = [
      ['CRM', '1234567'],
      ['CRO', '12345'],
      ['CRP', '06/12345'],
      ['CRN', '3-12345'],
      ['COREN', '123456-enf'],
      ['CREFITO', '12345-TO'],
      ['CREF', '012345-G/SP'],
    ];
    for (const [type, number] of accepts) {
      expect(() =>
        CouncilRegistration.validate(type, 'RJ', number),
      ).not.toThrow();
    }
    const rejects = [
      ['CRM', '12'], // curto demais
      ['CRM', '12345678'], // longo demais
      ['CRM', '123456-ENF'], // sufixo é do COREN
      ['CRO', '1234567'], // CRO tem até 6 dígitos
      ['COREN', '123456-XYZ'], // sufixo desconhecido
      ['CREFITO', '12345-Z'],
      ['CRP', '123/45'], // região com 3 dígitos
    ];
    for (const [type, number] of rejects) {
      expect(() => CouncilRegistration.validate(type, 'RJ', number)).toThrow(
        'Número de registro inválido',
      );
    }
  });

  it('normaliza para maiúsculas e a mensagem traz um exemplo do conselho', () => {
    expect(CouncilRegistration.validate('coren', 'sp', ' 123456-enf ')).toEqual(
      {
        type: 'COREN',
        uf: 'SP',
        number: '123456-ENF',
      },
    );
    expect(() => CouncilRegistration.validate('CRM', 'SP', 'x1')).toThrow(
      'Exemplo: 123456',
    );
  });
});
