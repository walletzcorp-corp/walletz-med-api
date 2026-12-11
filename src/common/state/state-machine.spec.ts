import {
  assertTransition,
  CONFIG_TRANSITIONS,
  LINK_TRANSITIONS,
  ORGANIZATION_TRANSITIONS,
  PATIENT_TRANSITIONS,
  RESOURCE_TRANSITIONS,
  UNIT_TRANSITIONS,
  USER_TRANSITIONS,
} from './state-machine';

describe('Máquinas de estado', () => {
  it('organização segue Rascunho → Em validação → Ativa → Suspensa → Encerrada', () => {
    const t = ORGANIZATION_TRANSITIONS;
    expect(() =>
      assertTransition(t, 'DRAFT', 'VALIDATING', 'org'),
    ).not.toThrow();
    expect(() =>
      assertTransition(t, 'VALIDATING', 'ACTIVE', 'org'),
    ).not.toThrow();
    expect(() =>
      assertTransition(t, 'ACTIVE', 'SUSPENDED', 'org'),
    ).not.toThrow();
    expect(() =>
      assertTransition(t, 'SUSPENDED', 'ACTIVE', 'org'),
    ).not.toThrow();
  });

  it('organização não pula etapas nem sai de Encerrada', () => {
    const t = ORGANIZATION_TRANSITIONS;
    expect(() => assertTransition(t, 'DRAFT', 'ACTIVE', 'org')).toThrow(
      'DRAFT → ACTIVE',
    );
    expect(() => assertTransition(t, 'CLOSED', 'ACTIVE', 'org')).toThrow();
  });

  it('unidade: bloqueia, reativa e inativa; inativa é final', () => {
    const t = UNIT_TRANSITIONS;
    expect(() =>
      assertTransition(t, 'ATIVA', 'BLOQUEADA', 'unidade'),
    ).not.toThrow();
    expect(() =>
      assertTransition(t, 'BLOQUEADA', 'ATIVA', 'unidade'),
    ).not.toThrow();
    expect(() =>
      assertTransition(t, 'RASCUNHO', 'BLOQUEADA', 'unidade'),
    ).toThrow();
    expect(() => assertTransition(t, 'INATIVA', 'ATIVA', 'unidade')).toThrow();
  });

  it('usuário: convidado só ativa pelo aceite; encerrado é final', () => {
    const t = USER_TRANSITIONS;
    expect(() =>
      assertTransition(t, 'INVITED', 'BLOCKED', 'usuário'),
    ).toThrow();
    expect(() =>
      assertTransition(t, 'ACTIVE', 'BLOCKED', 'usuário'),
    ).not.toThrow();
    expect(() => assertTransition(t, 'CLOSED', 'ACTIVE', 'usuário')).toThrow();
  });

  it('paciente alterna entre Ativo e Inativo e não aceita estado desconhecido', () => {
    const t = PATIENT_TRANSITIONS;
    expect(() =>
      assertTransition(t, 'ACTIVE', 'INACTIVE', 'paciente'),
    ).not.toThrow();
    expect(() =>
      assertTransition(t, 'INACTIVE', 'ACTIVE', 'paciente'),
    ).not.toThrow();
    expect(() => assertTransition(t, 'ACTIVE', 'ACTIVE', 'paciente')).toThrow();
  });

  it('vínculo, recurso e catálogo respeitam suas tabelas', () => {
    expect(() =>
      assertTransition(LINK_TRANSITIONS, 'PENDING', 'ACTIVE', 'vínculo'),
    ).not.toThrow();
    expect(() =>
      assertTransition(LINK_TRANSITIONS, 'ENDED', 'ACTIVE', 'vínculo'),
    ).toThrow();
    expect(() =>
      assertTransition(RESOURCE_TRANSITIONS, 'BLOCKED', 'ACTIVE', 'recurso'),
    ).not.toThrow();
    expect(() =>
      assertTransition(RESOURCE_TRANSITIONS, 'INACTIVE', 'ACTIVE', 'recurso'),
    ).toThrow();
    expect(() =>
      assertTransition(CONFIG_TRANSITIONS, 'DRAFT', 'PUBLISHED', 'catálogo'),
    ).toThrow();
    expect(() =>
      assertTransition(
        CONFIG_TRANSITIONS,
        'PUBLISHED',
        'SUPERSEDED',
        'catálogo',
      ),
    ).not.toThrow();
  });
});
