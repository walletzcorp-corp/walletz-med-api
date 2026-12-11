import { sanitizeForAudit } from './sanitize';

describe('sanitizeForAudit', () => {
  it('oculta senhas, tokens, segredos e hashes em qualquer nível', () => {
    const out = sanitizeForAudit({
      name: 'Ana',
      password: 'x',
      nested: { accessToken: 'abc', mfaSecret: 's', passwordHash: 'h', ok: 1 },
    }) as any;
    expect(out.name).toBe('Ana');
    expect(out.password).toBe('[REDACTED]');
    expect(out.nested.accessToken).toBe('[REDACTED]');
    expect(out.nested.mfaSecret).toBe('[REDACTED]');
    expect(out.nested.passwordHash).toBe('[REDACTED]');
    expect(out.nested.ok).toBe(1);
  });

  it('trunca textos longos', () => {
    const out = sanitizeForAudit({ note: 'a'.repeat(1000) }) as any;
    expect(out.note).toHaveLength(200);
  });
});
