import {
  base32Decode,
  base32Encode,
  generateTotpSecret,
  totpCode,
  verifyTotp,
} from './totp';

describe('TOTP (RFC 6238)', () => {
  // Vetor de teste oficial da RFC 6238: segredo ASCII "12345678901234567890".
  const secret = base32Encode(Buffer.from('12345678901234567890'));

  it('gera os códigos do vetor de teste da RFC (T=59 e T=1111111109)', () => {
    expect(totpCode(secret, 59_000, 8)).toBe('94287082');
    expect(totpCode(secret, 1_111_111_109_000, 8)).toBe('07081804');
  });

  it('Base32 faz ida e volta', () => {
    const bytes = Buffer.from('walletz-med');
    expect(base32Decode(base32Encode(bytes)).toString()).toBe('walletz-med');
  });

  it('aceita o código atual e rejeita códigos errados ou malformados', () => {
    const own = generateTotpSecret();
    const now = Date.now();
    expect(verifyTotp(own, totpCode(own, now), now)).toBe(true);
    expect(verifyTotp(own, 'abcdef', now)).toBe(false);
    expect(verifyTotp(own, '12345', now)).toBe(false);
  });

  it('aceita 1 janela de tolerância e rejeita código antigo', () => {
    const own = generateTotpSecret();
    const now = 1_800_000_000_000;
    expect(verifyTotp(own, totpCode(own, now - 30_000), now)).toBe(true);
    expect(verifyTotp(own, totpCode(own, now - 120_000), now)).toBe(false);
  });
});
