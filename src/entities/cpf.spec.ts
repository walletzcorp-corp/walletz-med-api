import { Cpf } from './cpf';

describe('Cpf', () => {
  it('aceita CPF válido com ou sem máscara', () => {
    expect(Cpf.isValid('52998224725')).toBe(true);
    expect(Cpf.isValid('529.982.247-25')).toBe(true);
  });

  it('rejeita dígito verificador errado, tamanho errado e sequência repetida', () => {
    expect(Cpf.isValid('52998224726')).toBe(false);
    expect(Cpf.isValid('5299822472')).toBe(false);
    expect(Cpf.isValid('11111111111')).toBe(false);
    expect(Cpf.isValid('')).toBe(false);
  });

  it('validate devolve só os dígitos e lança erro quando inválido', () => {
    expect(Cpf.validate('529.982.247-25')).toBe('52998224725');
    expect(() => Cpf.validate('123')).toThrow('CPF inválido.');
  });

  it('validateOptional trata vazio como nulo', () => {
    expect(Cpf.validateOptional('  ')).toBeNull();
    expect(Cpf.validateOptional(undefined)).toBeNull();
    expect(Cpf.validateOptional('52998224725')).toBe('52998224725');
  });

  it('formata e mascara', () => {
    expect(Cpf.format('52998224725')).toBe('529.982.247-25');
    expect(Cpf.mask('52998224725')).toBe('***.982.247-**');
    expect(Cpf.mask(null)).toBeNull();
  });
});
