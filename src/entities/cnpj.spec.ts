import { Cnpj } from './cnpj';

describe('Cnpj', () => {
  describe('CNPJ numérico (legado)', () => {
    it('aceita CNPJ válido com e sem máscara', () => {
      expect(Cnpj.isValid('11222333000181')).toBe(true);
      expect(Cnpj.isValid('11.222.333/0001-81')).toBe(true);
    });

    it('rejeita dígito verificador errado', () => {
      expect(Cnpj.isValid('11222333000182')).toBe(false);
      expect(Cnpj.isValid('11222333000191')).toBe(false);
    });

    it('rejeita sequências repetidas', () => {
      expect(Cnpj.isValid('00000000000000')).toBe(false);
      expect(Cnpj.isValid('11111111111111')).toBe(false);
    });

    it('preserva zeros à esquerda como texto', () => {
      const base = '000000000001';
      const cnpj = Cnpj.create(base + Cnpj.calculateCheckDigits(base));
      expect(cnpj.value.startsWith('0000')).toBe(true);
      expect(cnpj.value).toHaveLength(14);
    });
  });

  describe('CNPJ alfanumérico', () => {
    it('aceita o exemplo da documentação oficial da Receita (12ABC34501DE35)', () => {
      expect(Cnpj.isValid('12ABC34501DE35')).toBe(true);
      expect(Cnpj.isValid('12.ABC.345/01DE-35')).toBe(true);
    });

    it('normaliza letras minúsculas sem remover letras', () => {
      expect(Cnpj.normalize('12.abc.345/01de-35')).toBe('12ABC34501DE35');
    });

    it('rejeita dígito verificador errado', () => {
      expect(Cnpj.isValid('12ABC34501DE36')).toBe(false);
    });

    it('rejeita letras nas posições dos dígitos verificadores', () => {
      expect(Cnpj.isValid('12ABC34501DEAB')).toBe(false);
    });
  });

  describe('formato', () => {
    it('rejeita tamanho incorreto e caracteres inválidos', () => {
      expect(Cnpj.isValid('1234')).toBe(false);
      expect(Cnpj.isValid('')).toBe(false);
      expect(Cnpj.isValid('112223330001811')).toBe(false);
      expect(Cnpj.isValid('1122233300018!')).toBe(false);
    });

    it('formata, e separa raiz e estabelecimento', () => {
      const cnpj = Cnpj.create('11222333000181');
      expect(cnpj.formatted()).toBe('11.222.333/0001-81');
      expect(cnpj.root()).toBe('11222333');
      expect(cnpj.branch()).toBe('0001');
    });

    it('create lança erro para CNPJ inválido', () => {
      expect(() => Cnpj.create('11222333000182')).toThrow('CNPJ inválido.');
    });
  });
});
