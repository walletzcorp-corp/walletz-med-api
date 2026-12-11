import { PatientRules } from './patient.entity';

describe('PatientRules', () => {
  const now = new Date('2026-12-09T12:00:00.000Z');

  describe('nomes', () => {
    it('aceita nome com acento, apóstrofo e inicial minúscula', () => {
      expect(PatientRules.validateName('  maria   d’Ávila ')).toBe(
        'maria d’Ávila',
      );
    });
    it('rejeita nome curto ou com números', () => {
      expect(() => PatientRules.validateName('A')).toThrow();
      expect(() => PatientRules.validateName('Maria 2')).toThrow();
    });
    it('nome social vazio vira nulo', () => {
      expect(PatientRules.validateSocialName('  ')).toBeNull();
      expect(PatientRules.validateSocialName('Alex')).toBe('Alex');
    });
    it('searchKey remove acentos, caixa e espaços duplicados', () => {
      expect(PatientRules.searchKey('  JOSÉ   da Conceição ')).toBe(
        'jose da conceicao',
      );
    });
  });

  describe('data de nascimento e idade', () => {
    it('aceita data válida', () => {
      const date = PatientRules.validateBirthDate('1990-05-20', now);
      expect(date.toISOString()).toBe('1990-05-20T00:00:00.000Z');
    });
    it('rejeita formato inválido, data inexistente e futura', () => {
      expect(() => PatientRules.validateBirthDate('20/05/1990', now)).toThrow();
      expect(() => PatientRules.validateBirthDate('1990-02-31', now)).toThrow();
      expect(() => PatientRules.validateBirthDate('2027-01-01', now)).toThrow(
        'futura',
      );
    });
    it('rejeita idade acima de 130 anos', () => {
      expect(() => PatientRules.validateBirthDate('1800-01-01', now)).toThrow();
    });
    it('calcula idade completa considerando o aniversário', () => {
      const birth = new Date('2008-12-10T00:00:00.000Z');
      expect(PatientRules.ageOn(birth, now)).toBe(17);
      expect(PatientRules.ageOn(birth, new Date('2026-12-10T00:00:00Z'))).toBe(
        18,
      );
    });
    it('menor de 18 anos é menor; 18 completos é adulto', () => {
      expect(PatientRules.isMinor(new Date('2008-12-10T00:00:00Z'), now)).toBe(
        true,
      );
      expect(PatientRules.isMinor(new Date('2008-12-09T00:00:00Z'), now)).toBe(
        false,
      );
    });
  });

  describe('sexo, endereço e estado', () => {
    it('valida sexo', () => {
      expect(PatientRules.validateSex('female')).toBe('FEMALE');
      expect(PatientRules.validateSex('')).toBeNull();
      expect(() => PatientRules.validateSex('x')).toThrow();
    });
    it('normaliza CEP e UF', () => {
      const address = PatientRules.validateAddress({
        zipCode: '01310-100',
        state: 'sp',
        city: ' São Paulo ',
        complement: '  ',
      });
      expect(address).toEqual({
        zipCode: '01310100',
        state: 'SP',
        city: 'São Paulo',
        complement: null,
      });
    });
    it('rejeita CEP e UF inválidos', () => {
      expect(() => PatientRules.validateAddress({ zipCode: '123' })).toThrow();
      expect(() => PatientRules.validateAddress({ state: 'XX' })).toThrow();
    });
    it('só devolve os campos informados', () => {
      expect(PatientRules.validateAddress({})).toEqual({});
    });
    it('paciente inativo é bloqueado para operações', () => {
      expect(() => PatientRules.assertActive('INACTIVE')).toThrow();
      expect(() => PatientRules.assertActive('ACTIVE')).not.toThrow();
    });
  });
});
