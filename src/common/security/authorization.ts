import { Permission, roleHasPermission, RoleName } from './permissions';

/** Vínculo de um usuário com um papel e (opcionalmente) uma unidade, com vigência. */
export interface MembershipGrant {
  role: RoleName;
  unitId: string | null;
  startsAt: Date;
  endsAt: Date | null;
  status: 'ACTIVE' | 'SUSPENDED' | 'ENDED';
}

/** Identidade autenticada já validada no servidor. */
export interface AuthIdentity {
  userId: string;
  tenantId: string;
  email: string;
  mfaEnabled: boolean;
  grants: MembershipGrant[];
  supportAccessId?: string;
  /** Modo do acesso de suporte: READ (consulta) ou WRITE (consulta + cadastros). */
  supportMode?: 'READ' | 'WRITE';
}

/** Resultado do cálculo de escopo: todas as unidades ou uma lista restrita. */
export type UnitScope = 'ALL' | string[];

/** Indica se o vínculo está vigente no instante informado. */
export function isGrantEffective(grant: MembershipGrant, now: Date): boolean {
  if (grant.status !== 'ACTIVE') {
    return false;
  }
  if (grant.startsAt.getTime() > now.getTime()) {
    return false;
  }
  if (grant.endsAt !== null && grant.endsAt.getTime() <= now.getTime()) {
    return false;
  }
  return true;
}

/** Vínculos vigentes cujo papel concede a permissão. */
function effectiveGrantsFor(
  identity: AuthIdentity,
  permission: Permission,
  now: Date,
): MembershipGrant[] {
  return identity.grants.filter(
    (grant) =>
      isGrantEffective(grant, now) && roleHasPermission(grant.role, permission),
  );
}

/**
 * Calcula em quais unidades a identidade pode exercer a permissão.
 * Um vínculo sem unidade vale para a organização inteira ('ALL').
 * Retorna lista vazia quando não há permissão alguma.
 */
export function unitScopeFor(
  identity: AuthIdentity,
  permission: Permission,
  now: Date = new Date(),
): UnitScope {
  const grants = effectiveGrantsFor(identity, permission, now);
  const hasTenantWide = grants.some((grant) => grant.unitId === null);
  if (hasTenantWide) {
    return 'ALL';
  }
  return grants.map((grant) => grant.unitId as string);
}

/** Indica se a identidade possui a permissão em ao menos um escopo. */
export function hasPermission(
  identity: AuthIdentity,
  permission: Permission,
  now: Date = new Date(),
): boolean {
  return effectiveGrantsFor(identity, permission, now).length > 0;
}

/**
 * Indica se a identidade pode exercer a permissão sobre uma unidade específica.
 * Sem unitId, exige escopo de organização inteira.
 */
export function canAccessUnit(
  identity: AuthIdentity,
  permission: Permission,
  unitId: string | null,
  now: Date = new Date(),
): boolean {
  const scope = unitScopeFor(identity, permission, now);
  if (scope === 'ALL') {
    return true;
  }
  if (unitId === null) {
    return false;
  }
  return scope.includes(unitId);
}
