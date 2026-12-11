import { InsuranceRules } from './patient-insurance';

describe('InsuranceRules', () => {
  it('normaliza convênio, plano e carteirinha', () => {
    expect(InsuranceRules.validate(' Unimed ', ' ', ' ab123 ')).toEqual({
      insurerName: 'Unimed',
      planName: null,
      cardNumber: 'AB123',
    });
  });

  it('rejeita convênio ou carteirinha inválidos', () => {
    expect(() => InsuranceRules.validate('', null, '12345')).toThrow();
    expect(() => InsuranceRules.validate('Unimed', null, '1')).toThrow();
  });

  it('validade é opcional e precisa ser uma data', () => {
    expect(InsuranceRules.validateValidUntil(undefined)).toBeNull();
    expect(() => InsuranceRules.validateValidUntil('abc')).toThrow();
    expect(InsuranceRules.validateValidUntil('2027-01-31')).toBeInstanceOf(
      Date,
    );
  });

  it('identifica carteirinha vencida', () => {
    const now = new Date('2026-12-09T00:00:00Z');
    expect(InsuranceRules.isExpired(new Date('2026-01-01'), now)).toBe(true);
    expect(InsuranceRules.isExpired(new Date('2027-01-01'), now)).toBe(false);
    expect(InsuranceRules.isExpired(null, now)).toBe(false);
  });
});
