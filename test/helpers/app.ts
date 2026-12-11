import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomInt, randomUUID } from 'node:crypto';
import request = require('supertest');
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/app.setup';
import { PrismaService } from '../../src/prisma/prisma.service';
import {
  CNPJ_LOOKUP_PROVIDER,
  CnpjLookupProvider,
  CnpjRegistration,
} from '../../src/application/organization/cnpj-lookup';
import { ServiceUnavailableError } from '../../src/common/errors/common.errors';
import { Cnpj } from '../../src/entities/cnpj';

export const PASSWORD = 'Senha#Teste2026';
export const PLATFORM_EMAIL = 'platform@walletz.test';
export const PLATFORM_PASSWORD = 'Plataforma#2026test';

/** Provedor de CNPJ controlável pelo teste (simula a fonte externa; o resto é real). */
export class FakeCnpjProvider implements CnpjLookupProvider {
  readonly name = 'fake-provider';
  mode: 'found' | 'notfound' | 'down' = 'found';

  /** Devolve dados fictícios, "não encontrado" ou falha, conforme o modo. */
  async lookup(): Promise<CnpjRegistration | null> {
    if (this.mode === 'down') {
      throw new ServiceUnavailableError(
        'Provedor de consulta de CNPJ indisponível.',
      );
    }
    if (this.mode === 'notfound') {
      return null;
    }
    return {
      legalName: 'EMPRESA FICTICIA LTDA',
      tradeName: 'Ficticia',
      situation: 'ATIVA',
      municipality: 'São Paulo',
      uf: 'SP',
      zipCode: '01310100',
      street: 'Avenida Paulista',
      streetNumber: '1000',
      complement: null,
      district: 'Bela Vista',
    };
  }
}

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  fake: FakeCnpjProvider;
  http: () => ReturnType<typeof request>;
  platformToken: string;
  regionalId: string;
}

export interface Tenant {
  label: string;
  tenantId: string;
  orgId: string;
  adminId: string;
  adminEmail: string;
  adminToken: string;
}

/** Sobe a aplicação real (módulos, guards, pipes, filtros) contra o PostgreSQL de teste. */
export async function createTestContext(): Promise<TestContext> {
  const fake = new FakeCnpjProvider();
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CNPJ_LOOKUP_PROVIDER)
    .useValue(fake)
    .compile();
  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  const http = () => request(app.getHttpServer());
  const prisma = app.get(PrismaService);
  const platformToken = await loginToken(
    http,
    PLATFORM_EMAIL,
    PLATFORM_PASSWORD,
  );
  const regional = await prisma.regionalConfiguration.findUniqueOrThrow({
    where: { code: 'BR_SP' },
  });
  return { app, prisma, fake, http, platformToken, regionalId: regional.id };
}

/** Faz login pela API e devolve o token de acesso. */
export async function loginToken(
  http: () => ReturnType<typeof request>,
  email: string,
  password: string,
  mfaCode?: string,
): Promise<string> {
  const res = await http()
    .post('/auth/login')
    .send({ email, password, mfaCode });
  if (res.status !== 200) {
    throw new Error(
      `login falhou (${res.status}): ${JSON.stringify(res.body)}`,
    );
  }
  return res.body.accessToken;
}

/** Gera um CNPJ válido e aleatório (numérico ou alfanumérico). */
export function makeCnpj(alphanumeric = false): string {
  const alphabet = '0123456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const digits = '0123456789';
  let base = '';
  for (let i = 0; i < 12; i++) {
    const source = alphanumeric && i >= 2 ? alphabet : digits;
    base += source[randomInt(source.length)];
  }
  if (new Set(base).size === 1) {
    return makeCnpj(alphanumeric);
  }
  return base + Cnpj.calculateCheckDigits(base);
}

/** E-mail único para evitar colisão entre testes. */
export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID().slice(0, 8)}@exemplo.test`;
}

/** Cabeçalho Authorization. */
export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

/**
 * Provisiona um tenant pela API (como administrador da plataforma), aceita o convite do
 * administrador e leva a organização até Ativa (Rascunho → Em validação → Ativa).
 */
export async function onboard(
  ctx: TestContext,
  label: string,
  alphanumeric = false,
): Promise<Tenant> {
  const adminEmail = uniqueEmail(`admin-${label}`);
  const created = await ctx
    .http()
    .post('/tenants')
    .set(bearer(ctx.platformToken))
    .send({
      legalName: `Clínica ${label} LTDA`,
      tradeName: `Clínica ${label}`,
      cnpj: makeCnpj(alphanumeric),
      taxProfile: 'SIMPLES_NACIONAL',
      regionalConfigId: ctx.regionalId,
      contactEmail: uniqueEmail(`contato-${label}`),
      adminName: `Admin ${label}`,
      adminEmail,
    });
  if (created.status !== 201) {
    throw new Error(`provisionamento falhou: ${JSON.stringify(created.body)}`);
  }
  const accepted = await ctx
    .http()
    .post('/auth/invites/accept')
    .send({ token: created.body.adminInvite.token, password: PASSWORD });
  if (accepted.status !== 200) {
    throw new Error(`aceite falhou: ${JSON.stringify(accepted.body)}`);
  }
  const adminToken = await loginToken(ctx.http, adminEmail, PASSWORD);
  for (const to of ['VALIDATING', 'ACTIVE']) {
    const res = await ctx
      .http()
      .post('/organization/status')
      .set(bearer(adminToken))
      .send({ to });
    if (res.status !== 200) {
      throw new Error(`mudança de estado falhou: ${JSON.stringify(res.body)}`);
    }
  }
  const admin = await ctx.prisma.user.findUniqueOrThrow({
    where: { email: adminEmail },
  });
  return {
    label,
    tenantId: created.body.tenantId,
    orgId: created.body.organizationId,
    adminId: admin.id,
    adminEmail,
    adminToken,
  };
}

/** Cria e ativa uma unidade completa pela API. Devolve o id. */
export async function createActiveUnit(
  ctx: TestContext,
  token: string,
  label: string,
): Promise<string> {
  const created = await ctx
    .http()
    .post('/units')
    .set(bearer(token))
    .send({
      name: `Unidade ${label}`,
      address: 'Rua das Flores, 100',
      municipality: 'São Paulo',
      uf: 'SP',
      responsibleName: 'Responsável Fictício',
    });
  if (created.status !== 201) {
    throw new Error(`criar unidade falhou: ${JSON.stringify(created.body)}`);
  }
  const activated = await ctx
    .http()
    .post(`/units/${created.body.id}/status`)
    .set(bearer(token))
    .send({ to: 'ATIVA' });
  if (activated.status !== 200) {
    throw new Error(`ativar unidade falhou: ${JSON.stringify(activated.body)}`);
  }
  return created.body.id;
}

/** Convida um usuário com papel/unidade, aceita o convite e devolve id, e-mail e token de acesso. */
export async function inviteAndLogin(
  ctx: TestContext,
  adminToken: string,
  role: string,
  unitId?: string,
  extra: Record<string, unknown> = {},
) {
  const email = uniqueEmail(role.toLowerCase());
  const invited = await ctx
    .http()
    .post('/users/invite')
    .set(bearer(adminToken))
    .send({ email, name: `Usuário ${role}`, role, unitId, ...extra });
  if (invited.status !== 201) {
    throw new Error(`convite falhou: ${JSON.stringify(invited.body)}`);
  }
  await ctx
    .http()
    .post('/auth/invites/accept')
    .send({ token: invited.body.invite.token, password: PASSWORD });
  const token = await loginToken(ctx.http, email, PASSWORD);
  return {
    userId: invited.body.userId as string,
    email,
    token,
    inviteToken: invited.body.invite.token as string,
  };
}
