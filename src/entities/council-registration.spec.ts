import { CouncilRegistration } from './council-registration';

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
});
