import { Injectable } from '@nestjs/common';
import { ServiceUnavailableError } from '../../common/errors/common.errors';
import { Cnpj } from '../../entities/cnpj';

export interface CnpjRegistration {
  legalName: string | null;
  tradeName: string | null;
  situation: string | null;
  municipality: string | null;
  uf: string | null;
  zipCode: string | null;
  street: string | null;
  streetNumber: string | null;
  complement: string | null;
  district: string | null;
}

/** Contrato de um provedor de consulta cadastral de CNPJ. */
export interface CnpjLookupProvider {
  readonly name: string;
  /** Devolve os dados ou null se o CNPJ não existir; lança ServiceUnavailableError se o provedor falhar. */
  lookup(cnpj: string): Promise<CnpjRegistration | null>;
}

export const CNPJ_LOOKUP_PROVIDER = 'CNPJ_LOOKUP_PROVIDER';

/** Provedor BrasilAPI (público e gratuito). URL e timeout configuráveis por ambiente. */
export class BrasilApiCnpjProvider implements CnpjLookupProvider {
  readonly name = 'brasilapi';

  /**
   * Consulta GET {CNPJ_LOOKUP_URL}/{cnpj} com timeout.
   * Envia Accept e User-Agent: sem eles a BrasilAPI bloqueia a chamada (responde 429).
   * 404 ou 400 = CNPJ não encontrado/não aceito pelo provedor; 429 = limite de uso;
   * demais falhas = indisponível (o cadastro segue pelo fluxo manual).
   */
  async lookup(cnpj: string): Promise<CnpjRegistration | null> {
    const baseUrl =
      process.env.CNPJ_LOOKUP_URL ?? 'https://brasilapi.com.br/api/cnpj/v1';
    const timeoutMs = Number(process.env.CNPJ_LOOKUP_TIMEOUT_MS ?? 5000);
    const userAgent =
      process.env.CNPJ_LOOKUP_USER_AGENT ?? 'walletz-med-api/1.0';
    let response: Response;
    try {
      response = await fetch(`${baseUrl}/${cnpj}`, {
        headers: { Accept: 'application/json', 'User-Agent': userAgent },
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch {
      throw new ServiceUnavailableError(
        'Provedor de consulta de CNPJ indisponível.',
      );
    }
    if (response.status === 404 || response.status === 400) {
      return null;
    }
    if (response.status === 429) {
      throw new ServiceUnavailableError(
        'Limite de consultas de CNPJ atingido no provedor. Tente novamente em alguns instantes.',
      );
    }
    if (!response.ok) {
      throw new ServiceUnavailableError(
        `Provedor de consulta de CNPJ indisponível (HTTP ${response.status}).`,
      );
    }
    const body = (await response.json()) as Record<string, string | null>;
    return {
      legalName: body.razao_social ?? null,
      tradeName: body.nome_fantasia ?? null,
      situation: body.descricao_situacao_cadastral ?? null,
      municipality: body.municipio ?? null,
      uf: body.uf ?? null,
      zipCode: body.cep ?? null,
      street: body.logradouro ?? null,
      streetNumber: body.numero ?? null,
      complement: body.complemento ?? null,
      district: body.bairro ?? null,
    };
  }
}

/** Provedor desligado (CNPJ_LOOKUP_PROVIDER=none): sempre "indisponível", nunca inventa dados. */
export class DisabledCnpjProvider implements CnpjLookupProvider {
  readonly name = 'none';

  /** Informa que a consulta externa não está configurada. */
  async lookup(): Promise<CnpjRegistration | null> {
    throw new ServiceUnavailableError(
      'Consulta externa de CNPJ não configurada.',
    );
  }
}

export type LookupStatus =
  'INVALID' | 'NOT_FOUND' | 'FOUND' | 'PROVIDER_UNAVAILABLE';

/** Separa "passou na validação matemática" de "foi encontrado numa fonte externa". */
@Injectable()
export class CnpjLookupService {
  constructor(private readonly provider: CnpjLookupProvider) {}

  /**
   * Valida o CNPJ e, se válido, consulta o provedor.
   * Falha do provedor NÃO impede o cadastro: o cliente segue pelo fluxo manual.
   */
  async lookup(input: string) {
    const normalized = Cnpj.normalize(input);
    const mathematicallyValid = Cnpj.isValid(normalized);
    if (!mathematicallyValid) {
      return this.result('INVALID', normalized, false);
    }
    try {
      const registration = await this.provider.lookup(normalized);
      if (registration === null) {
        return this.result('NOT_FOUND', normalized, true);
      }
      return { ...this.result('FOUND', normalized, true), registration };
    } catch (error) {
      if (error instanceof ServiceUnavailableError) {
        return {
          ...this.result('PROVIDER_UNAVAILABLE', normalized, true),
          message: `${error.message} Prossiga com o preenchimento manual.`,
        };
      }
      throw error;
    }
  }

  /** Monta o resultado padrão indicando a fonte da verificação. */
  private result(
    status: LookupStatus,
    cnpj: string,
    mathematicallyValid: boolean,
  ) {
    return {
      status,
      cnpj,
      mathematicallyValid,
      source: this.provider.name,
      verifiedExternally: status === 'FOUND',
    } as Record<string, unknown> & { status: LookupStatus };
  }
}
