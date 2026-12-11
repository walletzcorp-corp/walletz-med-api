import { ConsentRecord, ConsentRules, ContactPolicy } from './consent.entity';

describe('ConsentRules', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  const future = new Date('2027-12-09T12:00:00Z');
  const past = new Date('2026-01-01T00:00:00Z');

  function consent(over: Partial<ConsentRecord> = {}): ConsentRecord {
    return {
      purpose: 'MARKETING',
      channel: 'WHATSAPP',
      status: 'GRANTED',
      validUntil: null,
      ...over,
    };
  }

  it('valida finalidade, canal e versão do termo', () => {
    expect(ConsentRules.validatePurpose('MARKETING')).toBe('MARKETING');
    expect(() => ConsentRules.validatePurpose('OUTRA')).toThrow();
    expect(ConsentRules.validateChannel('SMS')).toBe('SMS');
    expect(() => ConsentRules.validateChannel('FAX')).toThrow();
    expect(() => ConsentRules.validateTermVersion(' ')).toThrow();
    expect(ConsentRules.validateTermVersion(' v2 ')).toBe('v2');
  });

  it('validade, quando informada, precisa ser futura', () => {
    expect(ConsentRules.validateValidUntil(undefined, now)).toBeNull();
    expect(ConsentRules.validateValidUntil(future.toISOString(), now)).toEqual(
      future,
    );
    expect(() =>
      ConsentRules.validateValidUntil(past.toISOString(), now),
    ).toThrow();
    expect(() => ConsentRules.validateValidUntil('abc', now)).toThrow();
  });

  it('consentimento sem validade, ou com validade futura, vale', () => {
    expect(ConsentRules.isEffective(consent(), now)).toBe(true);
    expect(ConsentRules.isEffective(consent({ validUntil: future }), now)).toBe(
      true,
    );
  });

  it('consentimento revogado, substituído ou vencido não vale', () => {
    expect(ConsentRules.isEffective(consent({ status: 'REVOKED' }), now)).toBe(
      false,
    );
    expect(
      ConsentRules.isEffective(consent({ status: 'SUPERSEDED' }), now),
    ).toBe(false);
    expect(ConsentRules.isEffective(consent({ validUntil: past }), now)).toBe(
      false,
    );
  });

  it('hasValidConsent compara finalidade e canal', () => {
    const list = [consent()];
    expect(
      ConsentRules.hasValidConsent(list, 'MARKETING', 'WHATSAPP', now),
    ).toBe(true);
    expect(ConsentRules.hasValidConsent(list, 'MARKETING', 'EMAIL', now)).toBe(
      false,
    );
    expect(
      ConsentRules.hasValidConsent(list, 'TELEMEDICINE', 'WHATSAPP', now),
    ).toBe(false);
  });

  it('só consentimento ativo pode ser revogado', () => {
    expect(() => ConsentRules.assertRevocable('GRANTED')).not.toThrow();
    expect(() => ConsentRules.assertRevocable('REVOKED')).toThrow();
  });

  describe('menor de idade', () => {
    const guardian = { kind: 'LEGAL_GUARDIAN', canConsent: true, active: true };
    it('adulto consente sem responsável', () => {
      expect(() =>
        ConsentRules.assertGrantedByAuthorized(false, null),
      ).not.toThrow();
    });
    it('menor exige responsável legal ativo e autorizado', () => {
      expect(() =>
        ConsentRules.assertGrantedByAuthorized(true, null),
      ).toThrow();
      expect(() =>
        ConsentRules.assertGrantedByAuthorized(true, {
          ...guardian,
          canConsent: false,
        }),
      ).toThrow();
      expect(() =>
        ConsentRules.assertGrantedByAuthorized(true, {
          ...guardian,
          active: false,
        }),
      ).toThrow();
      expect(() =>
        ConsentRules.assertGrantedByAuthorized(true, {
          ...guardian,
          kind: 'COMPANION',
        }),
      ).toThrow();
      expect(() =>
        ConsentRules.assertGrantedByAuthorized(true, guardian),
      ).not.toThrow();
    });
  });
});

describe('ContactPolicy', () => {
  const now = new Date('2026-12-09T12:00:00Z');
  const marketingRevoked: ConsentRecord = {
    purpose: 'MARKETING',
    channel: 'WHATSAPP',
    status: 'REVOKED',
    validUntil: null,
  };

  it('comunicação assistencial é permitida mesmo com marketing bloqueado', () => {
    const decision = ContactPolicy.decide(
      'CARE',
      'WHATSAPP',
      [marketingRevoked],
      now,
    );
    expect(decision.allowed).toBe(true);
  });

  it('marketing sem consentimento é bloqueado (opt-in)', () => {
    expect(ContactPolicy.decide('MARKETING', 'WHATSAPP', [], now).allowed).toBe(
      false,
    );
    expect(
      ContactPolicy.decide('MARKETING', 'WHATSAPP', [marketingRevoked], now)
        .allowed,
    ).toBe(false);
  });

  it('marketing com consentimento válido no canal é permitido, em outro canal não', () => {
    const granted = { ...marketingRevoked, status: 'GRANTED' };
    expect(
      ContactPolicy.decide('MARKETING', 'WHATSAPP', [granted], now).allowed,
    ).toBe(true);
    expect(
      ContactPolicy.decide('MARKETING', 'SMS', [granted], now).allowed,
    ).toBe(false);
  });
});
