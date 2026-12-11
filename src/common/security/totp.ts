import { createHmac, randomBytes } from 'node:crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

/** Codifica bytes em Base32 (RFC 4648), formato esperado pelos apps autenticadores. */
export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32[(value << (5 - bits)) & 31];
  }
  return output;
}

/** Decodifica Base32 em bytes. */
export function base32Decode(text: string): Buffer {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of text.replace(/=+$/, '').toUpperCase()) {
    const index = BASE32.indexOf(char);
    if (index < 0) {
      throw new Error('Base32 inválido');
    }
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Gera um segredo TOTP aleatório de 160 bits em Base32. */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

/** Calcula o código TOTP (RFC 6238, HMAC-SHA1) para um instante. */
export function totpCode(
  secretBase32: string,
  atMs: number = Date.now(),
  digits: number = 6,
): string {
  const counter = Math.floor(atMs / 1000 / STEP_SECONDS);
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const hmac = createHmac('sha1', base32Decode(secretBase32))
    .update(message)
    .digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary = hmac.readUInt32BE(offset) & 0x7fffffff;
  return String(binary % 10 ** digits).padStart(digits, '0');
}

/** Confere um código aceitando 1 janela de tolerância para relógio dessincronizado. */
export function verifyTotp(
  secretBase32: string,
  code: string,
  atMs: number = Date.now(),
): boolean {
  if (!/^\d{6}$/.test(code)) {
    return false;
  }
  for (const drift of [-1, 0, 1]) {
    if (totpCode(secretBase32, atMs + drift * STEP_SECONDS * 1000) === code) {
      return true;
    }
  }
  return false;
}

/** Monta a URI otpauth:// que apps autenticadores leem por QR code. */
export function otpAuthUri(
  secret: string,
  account: string,
  issuer: string,
): string {
  const label = encodeURIComponent(`${issuer}:${account}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;
}
