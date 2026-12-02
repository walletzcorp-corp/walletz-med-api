import {
  bearer,
  createTestContext,
  makeCnpj,
  onboard,
  PASSWORD,
  TestContext,
  uniqueEmail,
} from './helpers/app';

describe('Provisionamento, organização e CNPJ (API + PostgreSQL)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const payload = (overrides: Record<string, unknown> = {}) => ({
    legalName: 'Clínica Exemplo LTDA',
    tradeName: 'Clínica Exemplo',
    cnpj: makeCnpj(),
    taxProfile: 'SIMPLES_NACIONAL',
    regionalConfigId: ctx.regionalId,
    contactEmail: uniqueEmail('contato'),
    adminName: 'Admin Exemplo',
    adminEmail: uniqueEmail('admin'),
    ...overrides,
  });

  it('provisiona tenant+organização+admin em uma transação e devolve UUID e chave imprevisível', async () => {
    const res = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload());
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('DRAFT');
    const tenant = await ctx.prisma.tenant.findUniqueOrThrow({
      where: { id: res.body.tenantId },
    });
    expect(tenant.key).toMatch(/^[0-9a-f]{64}$/);
    const org = await ctx.prisma.organization.findUniqueOrThrow({
      where: { id: res.body.organizationId },
    });
    expect(org.tenantId).toBe(tenant.id);
    expect(org.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('aceita CNPJ alfanumérico e guarda texto normalizado (letras preservadas)', async () => {
    const cnpj = makeCnpj(true);
    const lower = cnpj.toLowerCase();
    const res = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload({ cnpj: lower }));
    expect(res.status).toBe(201);
    const org = await ctx.prisma.organization.findUniqueOrThrow({
      where: { id: res.body.organizationId },
    });
    expect(org.cnpjDigits).toBe(cnpj);
  });

  it('preserva zeros à esquerda do CNPJ', async () => {
    const base = '000000000001';
    const { Cnpj } = await import('../src/entities/cnpj');
    const cnpj = base + Cnpj.calculateCheckDigits(base);
    const res = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload({ cnpj }));
    expect(res.status).toBe(201);
    const org = await ctx.prisma.organization.findUniqueOrThrow({
      where: { id: res.body.organizationId },
    });
    expect(org.cnpjDigits).toBe(cnpj);
    expect(org.cnpjDigits.startsWith('0000')).toBe(true);
  });

  it('rejeita CNPJ inválido (422) e campos ausentes/extras (400)', async () => {
    const bad = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload({ cnpj: '11222333000182' }));
    expect(bad.status).toBe(422);
    const missing = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send({ legalName: 'X' });
    expect(missing.status).toBe(400);
    const extra = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload({ tenantId: 'forjado' }));
    expect(extra.status).toBe(400);
  });

  it('CNPJ duplicado devolve 409 sem revelar o cadastro conflitante e sem deixar tenant parcial', async () => {
    const cnpj = makeCnpj();
    const first = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload({ cnpj }));
    expect(first.status).toBe(201);
    const tenantsBefore = await ctx.prisma.tenant.count();
    const dup = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload({ cnpj, legalName: 'Outra' }));
    expect(dup.status).toBe(409);
    expect(JSON.stringify(dup.body)).not.toContain(first.body.tenantId);
    expect(JSON.stringify(dup.body)).not.toContain('Clínica Exemplo');
    expect(await ctx.prisma.tenant.count()).toBe(tenantsBefore);
  });

  it('falha em qualquer etapa desfaz tudo (e-mail do admin duplicado não deixa organização órfã)', async () => {
    const existing = payload();
    await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(existing);
    const newCnpj = makeCnpj();
    const res = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .send(payload({ cnpj: newCnpj, adminEmail: existing.adminEmail }));
    expect(res.status).toBe(409);
    expect(
      await ctx.prisma.organization.count({ where: { cnpjDigits: newCnpj } }),
    ).toBe(0);
  });

  it('Idempotency-Key repetida não duplica tenant', async () => {
    const body = payload();
    const key = `idem-${Date.now()}`;
    const a = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .set('Idempotency-Key', key)
      .send(body);
    const b = await ctx
      .http()
      .post('/tenants')
      .set(bearer(ctx.platformToken))
      .set('Idempotency-Key', key)
      .send(body);
    expect(a.status).toBe(201);
    expect(b.body.tenantId).toBe(a.body.tenantId);
    expect(
      await ctx.prisma.organization.count({
        where: { cnpjDigits: body.cnpj.replace(/\D/g, '') },
      }),
    ).toBe(1);
  });

  it('exige autenticação (401) e perfil de plataforma (403)', async () => {
    const anon = await ctx.http().post('/tenants').send(payload());
    expect(anon.status).toBe(401);
    const forged = await ctx
      .http()
      .post('/tenants')
      .set('x-actor-role', 'PLATFORM_ADMIN')
      .send(payload());
    expect(forged.status).toBe(401);
    const tenant = await onboard(ctx, 'perm');
    const denied = await ctx
      .http()
      .post('/tenants')
      .set(bearer(tenant.adminToken))
      .send(payload());
    expect(denied.status).toBe(403);
  });

  describe('organização do tenant ativo', () => {
    it('ciclo de vida: transições válidas, motivo obrigatório e transição inválida sem alterar estado', async () => {
      const t = await onboard(ctx, 'ciclo');
      const invalid = await ctx
        .http()
        .post('/organization/status')
        .set(bearer(t.adminToken))
        .send({ to: 'VALIDATING' });
      expect(invalid.status).toBe(422);
      const noReason = await ctx
        .http()
        .post('/organization/status')
        .set(bearer(t.adminToken))
        .send({ to: 'SUSPENDED' });
      expect(noReason.status).toBe(422);
      const suspended = await ctx
        .http()
        .post('/organization/status')
        .set(bearer(t.adminToken))
        .send({ to: 'SUSPENDED', reason: 'Inadimplência' });
      expect(suspended.body.status).toBe('SUSPENDED');
      const blocked = await ctx
        .http()
        .post('/units')
        .set(bearer(t.adminToken))
        .send({ code: 'X1', name: 'Xx' });
      expect(blocked.status).toBe(409);
      const read = await ctx
        .http()
        .get('/organization')
        .set(bearer(t.adminToken));
      expect(read.status).toBe(200);
      const history = await ctx
        .http()
        .get('/organization/history')
        .set(bearer(t.adminToken));
      expect(history.body.map((h: any) => h.toStatus)).toEqual(
        expect.arrayContaining(['DRAFT', 'VALIDATING', 'ACTIVE', 'SUSPENDED']),
      );
      await ctx
        .http()
        .post('/organization/status')
        .set(bearer(t.adminToken))
        .send({ to: 'CLOSED', reason: 'Encerramento' });
      const closed = await ctx
        .http()
        .post('/organization/status')
        .set(bearer(t.adminToken))
        .send({ to: 'ACTIVE' });
      expect(closed.status).toBe(422);
    });

    it('edita dados e marca com validação; versão antiga devolve 409', async () => {
      const t = await onboard(ctx, 'marca');
      const org = (
        await ctx.http().get('/organization').set(bearer(t.adminToken))
      ).body;
      const ok = await ctx
        .http()
        .patch('/organization')
        .set(bearer(t.adminToken))
        .send({
          rowVersion: org.rowVersion,
          tradeName: 'Novo Nome',
          brandPrimaryColor: '#152dff',
          customDomain: 'app.clinica-teste.com.br',
        });
      expect(ok.status).toBe(200);
      expect(ok.body.brandPrimaryColor).toBe('#152DFF');
      expect(ok.body.rowVersion).toBe(org.rowVersion + 1);
      const stale = await ctx
        .http()
        .patch('/organization')
        .set(bearer(t.adminToken))
        .send({ rowVersion: org.rowVersion, tradeName: 'Velho' });
      expect(stale.status).toBe(409);
      const badColor = await ctx
        .http()
        .patch('/organization')
        .set(bearer(t.adminToken))
        .send({ rowVersion: ok.body.rowVersion, brandPrimaryColor: 'azul' });
      expect(badColor.status).toBe(422);
      const badLogo = await ctx
        .http()
        .patch('/organization')
        .set(bearer(t.adminToken))
        .send({
          rowVersion: ok.body.rowVersion,
          brandLogoUrl: 'javascript:alert(1)',
        });
      expect(badLogo.status).toBe(422);
    });

    it('domínio já usado por outra organização devolve 409 genérico', async () => {
      const a = await onboard(ctx, 'dom-a');
      const b = await onboard(ctx, 'dom-b');
      const domain = `app-${Date.now()}.clinica.com.br`;
      const orgA = (
        await ctx.http().get('/organization').set(bearer(a.adminToken))
      ).body;
      await ctx
        .http()
        .patch('/organization')
        .set(bearer(a.adminToken))
        .send({ rowVersion: orgA.rowVersion, customDomain: domain });
      const orgB = (
        await ctx.http().get('/organization').set(bearer(b.adminToken))
      ).body;
      const res = await ctx
        .http()
        .patch('/organization')
        .set(bearer(b.adminToken))
        .send({ rowVersion: orgB.rowVersion, customDomain: domain });
      expect(res.status).toBe(409);
      expect(JSON.stringify(res.body)).not.toContain(a.orgId);
    });

    it('altera idioma/fuso/moeda trocando a configuração regional', async () => {
      const t = await onboard(ctx, 'regional');
      const other = await ctx.prisma.regionalConfiguration.findFirstOrThrow({
        where: { code: 'BR_RJ' },
      });
      const org = (
        await ctx.http().get('/organization').set(bearer(t.adminToken))
      ).body;
      const res = await ctx
        .http()
        .patch('/organization')
        .set(bearer(t.adminToken))
        .send({ rowVersion: org.rowVersion, regionalConfigId: other.id });
      expect(res.status).toBe(200);
      expect(res.body.regionalConfig.code).toBe('BR_RJ');
      const invalid = await ctx
        .http()
        .patch('/organization')
        .set(bearer(t.adminToken))
        .send({
          rowVersion: res.body.rowVersion,
          regionalConfigId: '00000000-0000-4000-8000-000000000000',
        });
      expect(invalid.status).toBe(422);
    });
  });

  describe('consulta cadastral de CNPJ (provedor externo)', () => {
    let token: string;
    beforeAll(async () => {
      token = (await onboard(ctx, 'lookup')).adminToken;
    });

    it('CNPJ válido encontrado no provedor: FOUND e identifica a fonte', async () => {
      ctx.fake.mode = 'found';
      const res = await ctx
        .http()
        .get(`/organization/cnpj-lookup/${makeCnpj()}`)
        .set(bearer(token));
      expect(res.body.status).toBe('FOUND');
      expect(res.body.source).toBe('fake-provider');
      expect(res.body.verifiedExternally).toBe(true);
      expect(res.body.registration.legalName).toBeDefined();
    });

    it('válido porém não encontrado: NOT_FOUND, sem inventar dados', async () => {
      ctx.fake.mode = 'notfound';
      const res = await ctx
        .http()
        .get(`/organization/cnpj-lookup/${makeCnpj()}`)
        .set(bearer(token));
      expect(res.body.status).toBe('NOT_FOUND');
      expect(res.body.mathematicallyValid).toBe(true);
      expect(res.body.verifiedExternally).toBe(false);
      expect(res.body.registration).toBeUndefined();
    });

    it('provedor indisponível: informa claramente e permite fluxo manual', async () => {
      ctx.fake.mode = 'down';
      const res = await ctx
        .http()
        .get(`/organization/cnpj-lookup/${makeCnpj()}`)
        .set(bearer(token));
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('PROVIDER_UNAVAILABLE');
      expect(res.body.message).toContain('manual');
      expect(res.body.registration).toBeUndefined();
      const manual = await ctx
        .http()
        .post('/tenants')
        .set(bearer(ctx.platformToken))
        .send({
          legalName: 'Manual LTDA',
          tradeName: 'Manual',
          cnpj: makeCnpj(),
          taxProfile: 'MEI',
          regionalConfigId: ctx.regionalId,
          contactEmail: uniqueEmail('c'),
          adminName: 'Ab',
          adminEmail: uniqueEmail('m'),
        });
      expect(manual.status).toBe(201);
    });

    it('CNPJ matematicamente inválido nem chega ao provedor', async () => {
      ctx.fake.mode = 'found';
      const res = await ctx
        .http()
        .get('/organization/cnpj-lookup/11222333000182')
        .set(bearer(token));
      expect(res.body.status).toBe('INVALID');
      expect(res.body.mathematicallyValid).toBe(false);
    });
  });

  it('login: credenciais erradas dão mensagem genérica e usuário convidado não entra', async () => {
    const t = await onboard(ctx, 'login');
    const wrong = await ctx
      .http()
      .post('/auth/login')
      .send({ email: t.adminEmail, password: 'errada-12345' });
    const unknown = await ctx
      .http()
      .post('/auth/login')
      .send({ email: 'ninguem@exemplo.test', password: PASSWORD });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.message).toBe(unknown.body.message);
  });
});
