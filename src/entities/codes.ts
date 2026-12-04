import { randomBytes } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Geração de códigos automáticos e imutáveis (organização, unidade, recurso, catálogo). */
export class CodeGenerator {
  /** Código único da organização: ORG- + 8 caracteres aleatórios sem ambiguidade (0/O, 1/I). */
  static organizationCode(): string {
    const bytes = randomBytes(8);
    let suffix = '';
    for (const byte of bytes) {
      suffix += ALPHABET[byte % ALPHABET.length];
    }
    return `ORG-${suffix}`;
  }

  /** Código sequencial por organização: prefixo + número com 4 dígitos (ex.: UN-0001). */
  static sequential(prefix: string, sequence: number): string {
    return `${prefix}-${String(sequence).padStart(4, '0')}`;
  }
}
