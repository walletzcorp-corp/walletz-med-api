import {
  AuthIdentity,
  canAccessUnit,
  hasPermission,
  MembershipGrant,
  unitScopeFor,
} from './authorization';
import { roleHasPermission } from './permissions';

const NOW = new Date('2026-06-01T12:00:00Z');

function grant(partial: Partial<MembershipGrant>): MembershipGrant {
  return {
    role: 'ORG_ADMIN',
    unitId: null,
    startsAt: new Date('2026-01-01T00:00:00Z'),
    endsAt: null,
    status: 'ACTIVE',
    ...partial,
  };
}

function identity(grants: MembershipGrant[]): AuthIdentity {
  return {
    userId: 'u1',
    tenantId: 't1',
    email: 'a@x.test',
    mfaEnabled: false,
    grants,
  };
}

describe('Autorização (papel + escopo + vigência)', () => {
  it('administrador da organização tem escopo em todas as unidades', () => {
    const id = identity([grant({})]);
    expect(unitScopeFor(id, 'unit:write', NOW)).toBe('ALL');
    expect(canAccessUnit(id, 'unit:write', 'qualquer-unidade', NOW)).toBe(true);
  });

  it('gestor de unidade só atua na unidade do vínculo', () => {
    const id = identity([grant({ role: 'UNIT_MANAGER', unitId: 'u-A' })]);
    expect(unitScopeFor(id, 'resource:write', NOW)).toEqual(['u-A']);
    expect(canAccessUnit(id, 'resource:write', 'u-A', NOW)).toBe(true);
    expect(canAccessUnit(id, 'resource:write', 'u-B', NOW)).toBe(false);
    expect(canAccessUnit(id, 'resource:write', null, NOW)).toBe(false);
  });

  it('menor privilégio: recepção não escreve e auditor só lê', () => {
    const recepcao = identity([grant({ role: 'RECEPTION' })]);
    expect(hasPermission(recepcao, 'unit:read', NOW)).toBe(true);
    expect(hasPermission(recepcao, 'unit:write', NOW)).toBe(false);
    const auditor = identity([grant({ role: 'AUDITOR' })]);
    expect(hasPermission(auditor, 'audit:read', NOW)).toBe(true);
    expect(hasPermission(auditor, 'user:invite', NOW)).toBe(false);
  });

  it('administrador de plataforma provisiona, mas não lê dados de negócio', () => {
    expect(roleHasPermission('PLATFORM_ADMIN', 'tenant:provision')).toBe(true);
    expect(roleHasPermission('PLATFORM_ADMIN', 'regional:read')).toBe(true);
    expect(roleHasPermission('PLATFORM_ADMIN', 'org:read')).toBe(false);
    expect(roleHasPermission('PLATFORM_ADMIN', 'audit:read')).toBe(false);
  });

  it('ORG_ADMIN não provisiona tenants', () => {
    expect(roleHasPermission('ORG_ADMIN', 'tenant:provision')).toBe(false);
    expect(roleHasPermission('ORG_ADMIN', 'support:approve')).toBe(true);
  });

  it('vínculo vencido, futuro, suspenso ou encerrado não concede acesso', () => {
    const vencido = identity([
      grant({ endsAt: new Date('2026-05-31T00:00:00Z') }),
    ]);
    const futuro = identity([
      grant({ startsAt: new Date('2026-07-01T00:00:00Z') }),
    ]);
    const suspenso = identity([grant({ status: 'SUSPENDED' })]);
    const encerrado = identity([grant({ status: 'ENDED' })]);
    for (const id of [vencido, futuro, suspenso, encerrado]) {
      expect(hasPermission(id, 'org:read', NOW)).toBe(false);
      expect(unitScopeFor(id, 'org:read', NOW)).toEqual([]);
    }
  });

  it('combina vínculos: vigente em uma unidade e vencido em outra', () => {
    const id = identity([
      grant({ role: 'UNIT_MANAGER', unitId: 'u-A' }),
      grant({
        role: 'UNIT_MANAGER',
        unitId: 'u-B',
        endsAt: new Date('2026-01-02T00:00:00Z'),
      }),
    ]);
    expect(unitScopeFor(id, 'unit:write', NOW)).toEqual(['u-A']);
  });

  it('suporte é somente leitura', () => {
    const id = identity([grant({ role: 'SUPPORT' })]);
    expect(hasPermission(id, 'unit:read', NOW)).toBe(true);
    expect(hasPermission(id, 'unit:write', NOW)).toBe(false);
    expect(hasPermission(id, 'user:manage', NOW)).toBe(false);
  });

  it('suporte com alteração edita cadastros, mas nunca usuários, auditoria nem dados clínicos', () => {
    const id = identity([grant({ role: 'SUPPORT_EDITOR' })]);
    for (const permission of [
      'unit:write',
      'professional:write',
      'resource:write',
      'catalog:write',
    ] as const) {
      expect(hasPermission(id, permission, NOW)).toBe(true);
    }
    for (const permission of [
      'user:invite',
      'user:manage',
      'membership:manage',
      'org:write',
      'org:status',
      'audit:read',
      'support:approve',
      'patient:read',
      'patient:write',
      'patient:alert',
      'patient:consent',
      'patient:export',
    ] as const) {
      expect(hasPermission(id, permission, NOW)).toBe(false);
    }
  });
});
