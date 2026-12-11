/**
 * Catálogo de permissões e papéis do Módulo 1 (menor privilégio, BR-ORG-008).
 * O papel só dá a AÇÃO; o ESCOPO (tenant/unidade) e a VIGÊNCIA vêm do vínculo (membership).
 */
export const PERMISSIONS = [
  'tenant:provision',
  'support:request',
  'support:approve',
  'org:read',
  'org:write',
  'regional:read',
  'org:status',
  'unit:read',
  'unit:write',
  'unit:status',
  'user:read',
  'user:invite',
  'user:manage',
  'membership:manage',
  'professional:read',
  'professional:write',
  'link:manage',
  'resource:read',
  'resource:write',
  'catalog:read',
  'catalog:write',
  'catalog:publish',
  'audit:read',
  // Módulo 2 — Pacientes e consentimentos
  'patient:read',
  'patient:write',
  'patient:alert', // alergias/alertas clínicos: ato assistencial
  'patient:consent',
  'patient:export', // exportação de dados do titular (RN-010)
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export type RoleName =
  | 'PLATFORM_ADMIN'
  | 'ORG_ADMIN'
  | 'UNIT_MANAGER'
  | 'TECH_RESPONSIBLE'
  | 'PROFESSIONAL'
  | 'RECEPTION'
  | 'FINANCE_STOCK'
  | 'AUDITOR'
  | 'SUPPORT'
  | 'SUPPORT_EDITOR';

const READ_BASE: Permission[] = ['org:read', 'unit:read', 'regional:read'];

const SUPPORT_READ: Permission[] = [
  ...READ_BASE,
  'user:read',
  'professional:read',
  'resource:read',
  'catalog:read',
];

export const ROLE_PERMISSIONS: Record<RoleName, Permission[]> = {
  // Provisiona tenants e solicita suporte; NÃO lê dados de negócio do cliente.
  PLATFORM_ADMIN: ['tenant:provision', 'support:request', 'regional:read'],
  ORG_ADMIN: PERMISSIONS.filter(
    (p) => p !== 'tenant:provision' && p !== 'support:request',
  ),
  UNIT_MANAGER: [
    ...READ_BASE,
    'unit:write',
    'user:read',
    'professional:read',
    'link:manage',
    'resource:read',
    'resource:write',
    'catalog:read',
    'patient:read',
    'patient:write',
    'patient:consent',
  ],
  TECH_RESPONSIBLE: [
    ...READ_BASE,
    'professional:read',
    'professional:write',
    'link:manage',
    'resource:read',
    'catalog:read',
    'patient:read',
    'patient:alert',
  ],
  PROFESSIONAL: [
    ...READ_BASE,
    'professional:read',
    'resource:read',
    'catalog:read',
    'patient:read',
    'patient:alert',
  ],
  RECEPTION: [
    ...READ_BASE,
    'professional:read',
    'resource:read',
    'catalog:read',
    'patient:read',
    'patient:write',
    'patient:consent',
  ],
  FINANCE_STOCK: [...READ_BASE, 'catalog:read'],
  AUDITOR: [
    ...READ_BASE,
    'user:read',
    'professional:read',
    'resource:read',
    'catalog:read',
    'audit:read',
  ],
  // Suporte temporário: somente leitura, dentro da janela aprovada.
  SUPPORT: SUPPORT_READ,
  // Suporte temporário com alteração autorizada: altera apenas cadastros do Módulo 1
  // (unidades, profissionais, recursos, catálogo). Sem usuários, acessos, estado da
  // organização, auditoria nem dados clínicos (patient:*), que nunca são concedidos.
  SUPPORT_EDITOR: [
    ...SUPPORT_READ,
    'unit:write',
    'professional:write',
    'link:manage',
    'resource:write',
    'catalog:write',
  ],
};

/** Ações críticas que exigem MFA quando o ator o tiver habilitado (BR-ORG-010). */
export const CRITICAL_PERMISSIONS: Permission[] = [
  'membership:manage',
  'org:status',
  'user:manage',
];

/** Indica se o papel concede a permissão. */
export function roleHasPermission(
  role: RoleName,
  permission: Permission,
): boolean {
  const granted = ROLE_PERMISSIONS[role] ?? [];
  return granted.includes(permission);
}
