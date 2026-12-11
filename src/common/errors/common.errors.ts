import { DomainError } from './domain-error';

/** Registro inexistente OU pertencente a outro tenant (a resposta é a mesma de propósito). */
export class NotFoundError extends DomainError {
  readonly code = 'NOT_FOUND';
  constructor(entity: string) {
    super(`${entity} não encontrado(a).`);
  }
}

/** Violação de unicidade ou conflito de versão (HTTP 409). */
export class ConflictError extends DomainError {
  readonly code = 'CONFLICT';
}

/** Dado inválido ou regra de negócio violada (HTTP 422). */
export class ValidationError extends DomainError {
  readonly code = 'INVALID';
}

/** Autenticado, porém sem permissão para a ação (HTTP 403). */
export class ForbiddenError extends DomainError {
  readonly code = 'FORBIDDEN';
  constructor(message = 'Você não tem permissão para esta ação.') {
    super(message);
  }
}

/** Sem identidade válida (HTTP 401). */
export class UnauthorizedError extends DomainError {
  readonly code = 'UNAUTHORIZED';
  constructor(message = 'Autenticação necessária.') {
    super(message);
  }
}

/** Dependência externa indisponível ou não configurada (HTTP 503). */
export class ServiceUnavailableError extends DomainError {
  readonly code = 'UNAVAILABLE';
}

/** Recurso ainda não configurado neste ambiente (HTTP 501). */
export class NotConfiguredError extends DomainError {
  readonly code = 'NOT_CONFIGURED';
}

/** Transição de estado não permitida; inclui as pendências quando existirem. */
export class InvalidTransitionError extends DomainError {
  readonly code = 'INVALID';
  constructor(
    message: string,
    readonly pending: string[] = [],
  ) {
    super(message);
  }
}

/** Login exige o segundo fator; o cliente deve pedir o código e repetir (HTTP 401). */
export class MfaRequiredError extends DomainError {
  readonly code = 'UNAUTHORIZED';
  constructor(message = 'Informe o código MFA.') {
    super(message);
  }
}
