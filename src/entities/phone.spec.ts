import { Phone } from './phone';

describe('Phone', () => {
  it('normaliza fixo e celular com máscara', () => {
    expect(Phone.normalize('(11) 3333-4444')).toBe('1133334444');
    expect(Phone.normalize('(11) 98888-7777')).toBe('11988887777');
  });
  it('rejeita tamanho, DDD e celular sem 9', () => {
    expect(() => Phone.normalize('123')).toThrow();
    expect(() => Phone.normalize('(01) 3333-4444')).toThrow();
    expect(() => Phone.normalize('(11) 88888-7777')).toThrow();
  });
  it('opcional vazio vira null e formata para exibição', () => {
    expect(Phone.normalizeOptional('')).toBeNull();
    expect(Phone.normalizeOptional(undefined)).toBeNull();
    expect(Phone.format('11988887777')).toBe('(11) 98888-7777');
    expect(Phone.format('1133334444')).toBe('(11) 3333-4444');
  });
});
