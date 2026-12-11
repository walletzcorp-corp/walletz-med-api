import { NextFunction, Request, Response } from 'express';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { AuthIdentity } from '../security/authorization';
import { UnauthorizedError } from '../errors/common.errors';

export interface RequestContext {
  correlationId: string;
  origin: string;
  ip: string;
  /** Preenchida pelo AccessGuard depois de validar o token no servidor. */
  identity?: AuthIdentity;
}

const storage = new AsyncLocalStorage<RequestContext>();
const SAFE_ID = /^[A-Za-z0-9._-]{1,64}$/;

/** Lê um cabeçalho de correlação aceitando apenas valores seguros. */
function safeHeader(req: Request, name: string): string {
  const value = req.header(name);
  if (value && SAFE_ID.test(value)) {
    return value;
  }
  return randomUUID();
}

/**
 * Abre o contexto da requisição: correlation_id, origem e IP.
 * A identidade NUNCA vem de cabeçalhos do cliente; só o AccessGuard a define.
 */
export function requestContextMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const correlationId = safeHeader(req, 'x-correlation-id');
  res.setHeader('x-correlation-id', correlationId);
  const context: RequestContext = {
    correlationId,
    origin: `${req.method} ${req.path}`,
    ip: req.ip ?? req.socket.remoteAddress ?? 'unknown',
  };
  storage.run(context, next);
}

/** Executa uma função dentro de um contexto (usado em jobs e testes). */
export function runWithContext<T>(context: RequestContext, fn: () => T): T {
  return storage.run(context, fn);
}

/** Contexto atual; fora de requisição devolve um contexto de processo interno. */
export function currentContext(): RequestContext {
  return (
    storage.getStore() ?? {
      correlationId: randomUUID(),
      origin: 'internal',
      ip: 'local',
    }
  );
}

/** Define a identidade validada na requisição corrente. */
export function setIdentity(identity: AuthIdentity): void {
  const store = storage.getStore();
  if (store) {
    store.identity = identity;
  }
}

/** Identidade autenticada atual; erro de segurança se não houver (BR-ORG-007). */
export function currentIdentity(): AuthIdentity {
  const identity = storage.getStore()?.identity;
  if (!identity) {
    throw new UnauthorizedError();
  }
  return identity;
}

/** Tenant ativo, sempre derivado da identidade validada no servidor. */
export function currentTenantId(): string {
  return currentIdentity().tenantId;
}
