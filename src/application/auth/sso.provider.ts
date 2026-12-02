import { Injectable } from '@nestjs/common';
import { NotConfiguredError } from '../../common/errors/common.errors';

export interface SsoProviderInfo {
  name: string;
  protocol: 'OIDC' | 'SAML';
  configured: boolean;
}

/** Contrato que um provedor SSO (OIDC/SAML) precisa cumprir quando for homologado. */
export interface SsoProvider {
  readonly name: string;
  readonly protocol: 'OIDC' | 'SAML';
  isConfigured(): boolean;
  /** Devolve a URL de autorização do provedor. */
  startLogin(state: string): Promise<string>;
}

/**
 * Adaptador OIDC. Só se considera configurado com SSO_OIDC_ISSUER, SSO_OIDC_CLIENT_ID
 * e SSO_OIDC_CLIENT_SECRET. O fluxo completo (troca de código, validação do ID token)
 * depende de homologação com um provedor real (BR-ORG-017) e NÃO é simulado aqui.
 */
@Injectable()
export class OidcSsoProvider implements SsoProvider {
  readonly name = 'oidc';
  readonly protocol = 'OIDC' as const;

  /** Indica se as variáveis de ambiente do provedor estão presentes. */
  isConfigured(): boolean {
    return Boolean(
      process.env.SSO_OIDC_ISSUER &&
        process.env.SSO_OIDC_CLIENT_ID &&
        process.env.SSO_OIDC_CLIENT_SECRET,
    );
  }

  /** Falha de forma explícita: sem provedor homologado, nenhum acesso é concedido. */
  async startLogin(): Promise<string> {
    if (!this.isConfigured()) {
      throw new NotConfiguredError('SSO não configurado neste ambiente.');
    }
    throw new NotConfiguredError(
      'SSO configurado, porém o fluxo ainda não foi homologado com o provedor (BR-ORG-017).',
    );
  }
}
