import { PersonName } from './person-name';

describe('PersonName', () => {
  it('aceita nome iniciado em maiúscula', () => {
    expect(PersonName.validate('Maria Silva')).toBe('Maria Silva');
    expect(PersonName.validate("Ana D'Ávila")).toBe("Ana D'Ávila");
  });
  it('rejeita minúscula inicial, dígitos e nome curto', () => {
    expect(() => PersonName.validate('maria')).toThrow();
    expect(() => PersonName.validate('Maria 2')).toThrow();
    expect(() => PersonName.validate('M')).toThrow();
  });
});
