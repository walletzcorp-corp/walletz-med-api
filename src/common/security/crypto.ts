import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';

/** Chave de 32 bytes derivada do segredo de criptografia configurado no ambiente. */
function key(): Buffer {
  const secret = process.env.MFA_ENCRYPTION_KEY ?? process.env.JWT_SECRET ?? '';
  if (secret.length < 16) {
    throw new Error('MFA_ENCRYPTION_KEY (ou JWT_SECRET) não configurado.');
  }
  return createHash('sha256').update(secret).digest();
}

/** Criptografa um texto com AES-256-GCM; formato: iv.tag.dados (base64). */
export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, data].map((part) => part.toString('base64')).join('.');
}

/** Descriptografa um texto produzido por encryptSecret. */
export function decryptSecret(payload: string): string {
  const [iv, tag, data] = payload
    .split('.')
    .map((part) => Buffer.from(part, 'base64'));
  const decipher = createDecipheriv('aes-256-gcm', key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString(
    'utf8',
  );
}

/** Hash SHA-256 em hex (usado para guardar só o hash dos tokens de convite). */
export function sha256(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}
