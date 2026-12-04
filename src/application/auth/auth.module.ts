import { Global, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AccessGuard } from './access.guard';
import { AuthService } from './auth.service';
import { IdentityLoader } from './identity.loader';
import { MfaService } from './mfa.service';
import { PasswordResetService } from './password-reset.service';
import { OidcSsoProvider } from './sso.provider';
import { AuthController } from '../../apresentation/controllers/auth.controller';

/** Autenticação, MFA, SSO (adaptador) e o guard global de acesso. */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => {
        const secret = process.env.JWT_SECRET;
        if (!secret || secret.length < 32) {
          throw new Error('JWT_SECRET ausente ou com menos de 32 caracteres.');
        }
        return {
          secret,
          signOptions: {
            algorithm: 'HS256',
            expiresIn: (process.env.JWT_EXPIRES_IN ?? '2h') as any,
          },
          verifyOptions: { algorithms: ['HS256'] },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    IdentityLoader,
    MfaService,
    PasswordResetService,
    OidcSsoProvider,
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
  exports: [JwtModule, IdentityLoader, MfaService],
})
export class AuthModule {}
