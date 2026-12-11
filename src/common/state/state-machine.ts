import { InvalidTransitionError } from '../errors/common.errors';

export type TransitionTable<S extends string> = Record<S, S[]>;

/**
 * Verifica se a transição de estado é permitida pela tabela.
 * Lança InvalidTransitionError (HTTP 422) sem alterar nada quando não for.
 */
export function assertTransition<S extends string>(
  table: TransitionTable<S>,
  from: S,
  to: S,
  label: string,
): void {
  const allowed = table[from] ?? [];
  if (!allowed.includes(to)) {
    throw new InvalidTransitionError(
      `Transição inválida para ${label}: ${from} → ${to}.`,
    );
  }
}

/** Organização: Rascunho → Em validação → Ativa → Suspensa → Encerrada (BR-ORG-003). */
export const ORGANIZATION_TRANSITIONS: TransitionTable<string> = {
  DRAFT: ['VALIDATING', 'CLOSED'],
  VALIDATING: ['DRAFT', 'ACTIVE', 'CLOSED'],
  ACTIVE: ['SUSPENDED', 'CLOSED'],
  SUSPENDED: ['ACTIVE', 'CLOSED'],
  CLOSED: [],
  INACTIVE: [],
};

/** Unidade: Rascunho → Ativa → Bloqueada → Inativa (BR-ORG-004). */
export const UNIT_TRANSITIONS: TransitionTable<string> = {
  RASCUNHO: ['ATIVA', 'INATIVA'],
  ATIVA: ['BLOQUEADA', 'INATIVA'],
  BLOQUEADA: ['ATIVA', 'INATIVA'],
  INATIVA: [],
};

/** Usuário: Convidado → Ativo → Bloqueado → Encerrado. */
export const USER_TRANSITIONS: TransitionTable<string> = {
  INVITED: ['ACTIVE', 'CLOSED'],
  ACTIVE: ['BLOCKED', 'CLOSED'],
  BLOCKED: ['ACTIVE', 'CLOSED'],
  CLOSED: [],
};

/** Vínculo profissional: Pendente → Vigente → Expirado/Suspenso → Encerrado. */
export const LINK_TRANSITIONS: TransitionTable<string> = {
  PENDING: ['ACTIVE', 'ENDED'],
  ACTIVE: ['EXPIRED', 'SUSPENDED', 'ENDED'],
  EXPIRED: ['ENDED'],
  SUSPENDED: ['ACTIVE', 'ENDED'],
  ENDED: [],
};

/** Recurso: Rascunho → Ativo → Bloqueado → Inativo. */
export const RESOURCE_TRANSITIONS: TransitionTable<string> = {
  DRAFT: ['ACTIVE', 'INACTIVE'],
  ACTIVE: ['BLOCKED', 'INACTIVE'],
  BLOCKED: ['ACTIVE', 'INACTIVE'],
  INACTIVE: [],
};

/** Paciente: Ativo ⇄ Inativo (nunca excluído; o histórico permanece). */
export const PATIENT_TRANSITIONS: TransitionTable<string> = {
  ACTIVE: ['INACTIVE'],
  INACTIVE: ['ACTIVE'],
};

/** Configuração/catálogo: Rascunho → Aprovada → Publicada → Substituída. */
export const CONFIG_TRANSITIONS: TransitionTable<string> = {
  DRAFT: ['APPROVED'],
  APPROVED: ['PUBLISHED', 'DRAFT'],
  PUBLISHED: ['SUPERSEDED'],
  SUPERSEDED: [],
};
