import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import {
  IS_PUBLIC,
  REQUIRED_PERMISSION,
} from '../../common/security/decorators';
import { hasPermission } from '../../common/security/authorization';
import {
  CRITICAL_PERMISSIONS,
  Permission,
} from '../../common/security/permissions';
import {
  ForbiddenError,
  UnauthorizedError,
} from '../../common/errors/common.errors';
import { setIdentity } from '../../common/context/request-context';
import { AuditService } from '../shared/audit.service';
import { IdentityLoader, TokenPayload } from './identity.loader';
import { MfaService } from './mfa.service';

/**
 * Guard global. Para cada rota não pública:
 * 1) valida o token; 2) recarrega a identidade do banco (tenant vem daqui, nunca do cliente);
 * 3) confere a permissão exigida; 4) em ação crítica, exige MFA se o ator o habilitou;
 * 5) audita negações.
 */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly loader: IdentityLoader,
    private readonly audit: AuditService,
    private readonly mfa: MfaService,
  ) {}

  /** Decide se a requisição pode seguir para o controller. */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) {
      return true;
    }
    const request = context.switchToHttp().getRequest<Request>();
    const payload = await this.verifyToken(request);
    const identity = await this.loader.load(payload);
    setIdentity(identity);

    const permission = this.reflector.getAllAndOverride<Permission>(
      REQUIRED_PERMISSION,
      targets,
    );
    if (!permission) {
      return true;
    }
    if (!hasPermission(identity, permission)) {
      await this.audit.record({
        action: 'ACCESS_DENIED',
        object: `permission:${permission}`,
        result: 'DENIED',
      });
      throw new ForbiddenError();
    }
    if (CRITICAL_PERMISSIONS.includes(permission)) {
      await this.mfa.assertCriticalAction(
        identity,
        request.header('x-mfa-code'),
      );
    }
    return true;
  }

  /** Extrai e valida o JWT do cabeçalho Authorization: Bearer. */
  private async verifyToken(request: Request): Promise<TokenPayload> {
    const header = request.header('authorization') ?? '';
    if (!header.startsWith('Bearer ')) {
      throw new UnauthorizedError();
    }
    try {
      return await this.jwt.verifyAsync<TokenPayload>(header.slice(7));
    } catch {
      throw new UnauthorizedError('Sessão inválida ou expirada.');
    }
  }
}
