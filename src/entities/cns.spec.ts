import { Cns } from './cns';

describe('Cns', () => {
  it('aceita CNS provisório válido', () => {
    expect(Cns.isValid('898001160660001')).toBe(true);
  });

  it('aceita CNS definitivo válido (sufixo 000 e sufixo 001)', () => {
    expect(Cns.isValid('100000000000007')).toBe(true);
    expect(Cns.isValid('200000000030018')).toBe(true);
  });

  it('rejeita número com dígito errado, tamanho errado ou iniciado por 3-6', () => {
    expect(Cns.isValid('898001160660002')).toBe(false);
    expect(Cns.isValid('8980011606600')).toBe(false);
    expect(Cns.isValid('300000000000000')).toBe(false);
  });

  it('validate normaliza e lança erro quando inválido', () => {
    expect(Cns.validate('898 0011 6066 0001')).toBe('898001160660001');
    expect(() => Cns.validate('1')).toThrow('CNS inválido.');
  });

  it('validateOptional trata vazio como nulo e mask esconde o início', () => {
    expect(Cns.validateOptional('')).toBeNull();
    expect(Cns.mask('898001160660001')).toBe('***********0001');
    expect(Cns.mask(null)).toBeNull();
  });
});
