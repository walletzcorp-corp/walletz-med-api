import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../../application/auth/auth.service';
import { MfaService } from '../../application/auth/mfa.service';
import { Public } from '../../common/security/decorators';
import { currentIdentity } from '../../common/context/request-context';
import { AcceptInviteDto, LoginDto, MfaCodeDto } from '../dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly mfa: MfaService,
  ) {}

  /** Login por e-mail/senha (+ código MFA se habilitado). */
  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Entrar' })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.email, dto.password, dto.mfaCode);
  }

  /** Aceita um convite e define a senha. */
  @Public()
  @Post('invites/accept')
  @HttpCode(200)
  @ApiOperation({ summary: 'Aceitar convite' })
  acceptInvite(@Body() dto: AcceptInviteDto) {
    return this.auth.acceptInvite(dto.token, dto.password, dto.name);
  }

  /** Perfil da sessão, permissões efetivas e marca da organização. */
  @Get('me')
  @ApiOperation({ summary: 'Sessão atual' })
  me() {
    return this.auth.me(currentIdentity());
  }

  /** Lista provedores SSO e se estão configurados. */
  @Public()
  @Get('sso/providers')
  @ApiOperation({ summary: 'Provedores SSO' })
  ssoProviders() {
    return this.auth.listSsoProviders();
  }

  /** Inicia SSO; responde 501 se não houver provedor homologado. */
  @Public()
  @Get('sso/start')
  @ApiOperation({ summary: 'Iniciar SSO' })
  async ssoStart() {
    return { url: await this.auth.startSso() };
  }

  /** Gera segredo TOTP para configurar o app autenticador. */
  @Post('mfa/setup')
  @ApiOperation({ summary: 'Configurar MFA' })
  mfaSetup() {
    return this.mfa.setup(currentIdentity());
  }

  /** Ativa o MFA com um código válido. */
  @Post('mfa/enable')
  @HttpCode(204)
  @ApiOperation({ summary: 'Ativar MFA' })
  mfaEnable(@Body() dto: MfaCodeDto) {
    return this.mfa.enable(currentIdentity(), dto.code);
  }

  /** Desativa o MFA com um código válido. */
  @Post('mfa/disable')
  @HttpCode(204)
  @ApiOperation({ summary: 'Desativar MFA' })
  mfaDisable(@Body() dto: MfaCodeDto) {
    return this.mfa.disable(currentIdentity(), dto.code);
  }
}
