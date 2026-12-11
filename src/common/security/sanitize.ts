const SENSITIVE_KEY =
  /pass|senha|token|secret|segredo|hash|mfa|authorization|cookie/i;
const MAX_STRING = 200;

/**
 * Remove segredos e limita o tamanho de valores antes de gravar em auditoria.
 * Chaves sensíveis viram '[REDACTED]'; textos muito longos são truncados.
 */
export function sanitizeForAudit(value: unknown, depth: number = 0): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (depth > 4) {
    return '[TRUNCATED]';
  }
  if (typeof value === 'string') {
    return value.slice(0, MAX_STRING);
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitizeForAudit(item, depth + 1));
  }
  if (typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (SENSITIVE_KEY.test(key)) {
        result[key] = '[REDACTED]';
      } else {
        result[key] = sanitizeForAudit(item, depth + 1);
      }
    }
    return result;
  }
  return value;
}
