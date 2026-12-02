import { SetMetadata } from '@nestjs/common';
import { Permission } from './permissions';

export const IS_PUBLIC = 'isPublic';
export const REQUIRED_PERMISSION = 'requiredPermission';

/** Marca a rota como pública (login, aceite de convite). Todas as demais exigem autenticação. */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Exige a permissão para a rota; é verificada no servidor pelo AccessGuard. */
export const RequirePermission = (permission: Permission) =>
  SetMetadata(REQUIRED_PERMISSION, permission);
