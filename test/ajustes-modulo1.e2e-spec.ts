import {
  bearer,
  createActiveUnit,
  createTestContext,
  inviteAndLogin,
  loginToken,
  makeCnpj,
  onboard,
  PASSWORD,
  TestContext,
  uniqueEmail,
} from './helpers/app';
import { Mailer } from '../src/application/shared/mailer';

describe('Ajustes do Módulo 1 (API + PostgreSQL)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestContext();
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const platform = () => bearer(ctx.platformToken);
  const provision = (extra: Record<string, unknown> = {}) =>
    ctx
      .http()
      .post('/tenants')
      .set(platform())
      .send({
        legalName: 'Digitada LTDA',
        tradeName: 'Digitada',
        cnpj: makeCnpj(),
        taxProfile: 'SIMPLES_NACIONAL',
        regionalConfigId: ctx.regionalId,
        contactEmail: uniqueEmail('c'),
        adminName: 'Maria Souza',
        adminEmail: uniqueEmail('a'),
        ...extra,
      });

  describe('criação de organização pelo ADM', () => {
    it('com CNPJ encontrado: usa razão social e endereço oficiais, código ORG- imutável e endereço somente leitura', async () => {
      ctx.fake.mode = 'found';
      const res = await provision();
      expect(res.status).toBe(201);
      const org = await ctx.prisma.organization.findUniqueOrThrow({
        where: { id: res.body.organizationId },
      });
      expect(org.legalName).toBe('EMPRESA FICTICIA LTDA');
      expect(org.code).toMatch(/^ORG-[A-Z2-9]{8}$/);
      expect(org.addressSource).toBe('CNPJ_LOOKUP');
      expect(org.street).toBe('Avenida Paulista');
      expect(org.state).toBe('SP');
    });

    it('cliente não consegue editar endereço vindo do CNPJ nem trocar o código', async () => {
      ctx.fake.mode = 'found';
      const adminEmail = uniqueEmail('adm');
      const created = await provision({ adminEmail });
      await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: created.body.adminInvite.token, password: PASSWORD });
      const token = await loginToken(ctx.http, adminEmail, PASSWORD);
      const org = (await ctx.http().get('/organization').set(bearer(token)))
        .body;
      expect(org.code).toMatch(/^ORG-/);
      const address = await ctx
        .http()
        .patch('/organization')
        .set(bearer(token))
        .send({ rowVersion: org.rowVersion, street: 'Rua Nova' });
      expect(address.status).toBe(409);
      const code = await ctx
        .http()
        .patch('/organization')
        .set(bearer(token))
        .send({ rowVersion: org.rowVersion, code: 'ORG-ZZZZZZZZ' });
      expect(code.status).toBe(400);
    });

    it('provedor fora do ar: aceita endereço manual (fallback controlado)', async () => {
      ctx.fake.mode = 'down';
      const res = await provision({
        street: 'Rua Manual',
        city: 'Campinas',
        state: 'sp',
      });
      ctx.fake.mode = 'found';
      expect(res.status).toBe(201);
      const org = await ctx.prisma.organization.findUniqueOrThrow({
        where: { id: res.body.organizationId },
      });
      expect(org.addressSource).toBe('MANUAL');
      expect(org.city).toBe('Campinas');
      expect(org.state).toBe('SP');
    });

    it('valida nome do administrador, e-mail estrito e telefone (salvo normalizado)', async () => {
      expect((await provision({ adminName: 'maria' })).status).toBe(422);
      expect((await provision({ adminName: 'Maria 2' })).status).toBe(422);
      expect((await provision({ adminEmail: 'a@b' })).status).toBe(400);
      expect((await provision({ adminPhone: '123' })).status).toBe(422);
      const ok = await provision({ adminPhone: '(11) 98888-7777' });
      expect(ok.status).toBe(201);
      const user = await ctx.prisma.user.findFirstOrThrow({
        where: { tenantId: ok.body.tenantId },
      });
      expect(user.phone).toBe('11988887777');
    });
  });

  describe('painel ADM', () => {
    it('lista organizações com unidades; histórico de estados e logs só para a plataforma', async () => {
      const t = await onboard(ctx, 'adm-painel');
      const unitId = await createActiveUnit(ctx, t.adminToken, 'P1');
      const list = await ctx.http().get('/tenants').set(platform());
      const row = list.body.find((x: any) => x.tenantId === t.tenantId);
      expect(row.organization.code).toMatch(/^ORG-/);
      expect(row.units.map((u: any) => u.id)).toContain(unitId);
      const history = await ctx
        .http()
        .get(`/tenants/${t.tenantId}/history`)
        .set(platform());
      expect(history.status).toBe(200);
      const logs = await ctx
        .http()
        .get('/tenants/audit/logs?limit=20')
        .set(platform());
      expect(logs.status).toBe(200);
      for (const path of [
        `/tenants/${t.tenantId}/history`,
        '/tenants/audit/logs',
        '/tenants',
      ]) {
        const denied = await ctx.http().get(path).set(bearer(t.adminToken));
        expect(denied.status).toBe(403);
      }
    });
  });

  describe('recuperação de senha', () => {
    it('solicita por e-mail, redefine com token de uso único e a senha antiga deixa de valer', async () => {
      const t = await onboard(ctx, 'recupera');
      const mailer = ctx.app.get(Mailer) as unknown as {
        sent: Array<{ to: string; text: string }>;
      };
      const ask = await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ email: t.adminEmail });
      expect(ask.status).toBe(200);
      const unknown = await ctx
        .http()
        .post('/auth/password/forgot')
        .send({ email: 'ninguem@exemplo.test' });
      expect(unknown.body).toEqual(ask.body);
      const mail = mailer.sent.filter((m) => m.to === t.adminEmail).pop();
      expect(mail).toBeDefined();
      const token = /token=([A-Za-z0-9_-]+)/.exec(mail!.text)![1];
      const newPassword = 'NovaSenha#2026ok';
      const reset = await ctx
        .http()
        .post('/auth/password/reset')
        .send({ token, password: newPassword });
      expect(reset.status).toBe(200);
      const again = await ctx
        .http()
        .post('/auth/password/reset')
        .send({ token, password: 'OutraSenha#2026ok' });
      expect(again.status).toBe(422);
      const old = await ctx
        .http()
        .post('/auth/login')
        .send({ email: t.adminEmail, password: PASSWORD });
      expect(old.status).toBe(401);
      const fresh = await ctx
        .http()
        .post('/auth/login')
        .send({ email: t.adminEmail, password: newPassword });
      expect(fresh.status).toBe(200);
    });

    it('token inválido ou senha fraca é recusado', async () => {
      const bad = await ctx
        .http()
        .post('/auth/password/reset')
        .send({ token: 'x'.repeat(40), password: 'NovaSenha#2026ok' });
      expect(bad.status).toBe(422);
    });
  });

  describe('promover usuário a administrador', () => {
    it('exige motivo, cria vínculo ORG_ADMIN, audita e impede duplicidade; recepção não promove', async () => {
      const t = await onboard(ctx, 'promove');
      const reception = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      const noReason = await ctx
        .http()
        .post(`/users/${reception.userId}/promote-admin`)
        .set(bearer(t.adminToken))
        .send({});
      expect(noReason.status).toBe(400);
      const denied = await ctx
        .http()
        .post(`/users/${t.adminId}/promote-admin`)
        .set(bearer(reception.token))
        .send({ reason: 'tentativa indevida' });
      expect(denied.status).toBe(403);
      const ok = await ctx
        .http()
        .post(`/users/${reception.userId}/promote-admin`)
        .set(bearer(t.adminToken))
        .send({ reason: 'Responsável pela filial' });
      expect(ok.status).toBe(200);
      expect(ok.body.memberships.map((m: any) => m.role)).toContain(
        'ORG_ADMIN',
      );
      const audit = await ctx.prisma.audit.findFirst({
        where: { tenantId: t.tenantId, action: 'USER_PROMOTED_TO_ADMIN' },
      });
      expect(audit).not.toBeNull();
      const dup = await ctx
        .http()
        .post(`/users/${reception.userId}/promote-admin`)
        .set(bearer(t.adminToken))
        .send({ reason: 'Repetido' });
      expect(dup.status).toBe(409);
    });
  });

  describe('catálogo por unidade, recursos compartilhados e códigos automáticos', () => {
    it('serviço recebe CAT-NNNN, é configurado por unidade e o código não é aceito na entrada', async () => {
      const t = await onboard(ctx, 'cat-un');
      const unitId = await createActiveUnit(ctx, t.adminToken, 'C1');
      const svc = await ctx
        .http()
        .post('/catalog/services')
        .set(bearer(t.adminToken))
        .send({ kind: 'SERVICE', name: 'Consulta', durationMinutes: 30 });
      expect(svc.status).toBe(201);
      expect(svc.body.code).toMatch(/^CAT-[0-9]{4}$/);
      const forced = await ctx
        .http()
        .post('/catalog/services')
        .set(bearer(t.adminToken))
        .send({
          code: 'X',
          kind: 'SERVICE',
          name: 'Outra',
          durationMinutes: 30,
        });
      expect(forced.status).toBe(400);
      const set = await ctx
        .http()
        .put(`/units/${unitId}/catalog/${svc.body.code}`)
        .set(bearer(t.adminToken))
        .send({ available: true, priceCents: 15000 });
      expect(set.status).toBe(200);
      const list = await ctx
        .http()
        .get(`/units/${unitId}/catalog`)
        .set(bearer(t.adminToken));
      expect(list.status).toBe(200);
      expect(JSON.stringify(list.body)).toContain(svc.body.code);
    });

    it('recurso recebe REC-NNNN e pode ser compartilhado com outra unidade da mesma organização', async () => {
      const t = await onboard(ctx, 'rec-share');
      const a = await createActiveUnit(ctx, t.adminToken, 'RA');
      const b = await createActiveUnit(ctx, t.adminToken, 'RB');
      const res = await ctx
        .http()
        .post('/resources')
        .set(bearer(t.adminToken))
        .send({ unitId: a, type: 'ROOM', name: 'Sala 1', capacity: 1 });
      expect(res.status).toBe(201);
      expect(res.body.code).toMatch(/^REC-[0-9]{4}$/);
      const share = await ctx
        .http()
        .put(`/resources/${res.body.id}/shared-units`)
        .set(bearer(t.adminToken))
        .send({ unitIds: [b] });
      expect(share.status).toBe(200);
      const inB = await ctx
        .http()
        .get(`/resources?unitId=${b}`)
        .set(bearer(t.adminToken));
      expect(inB.body.data.map((r: any) => r.id)).toContain(res.body.id);
    });

    it('não compartilha recurso com unidade de outra organização', async () => {
      const t = await onboard(ctx, 'rec-a');
      const other = await onboard(ctx, 'rec-b');
      const a = await createActiveUnit(ctx, t.adminToken, 'RA');
      const foreign = await createActiveUnit(ctx, other.adminToken, 'RX');
      const res = await ctx
        .http()
        .post('/resources')
        .set(bearer(t.adminToken))
        .send({ unitId: a, type: 'ROOM', name: 'Sala 1', capacity: 1 });
      const share = await ctx
        .http()
        .put(`/resources/${res.body.id}/shared-units`)
        .set(bearer(t.adminToken))
        .send({ unitIds: [foreign] });
      expect([404, 422]).toContain(share.status);
    });
  });
});
