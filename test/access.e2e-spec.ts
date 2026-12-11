import { generateTotpSecret, totpCode } from '../src/common/security/totp';
import { decryptSecret } from '../src/common/security/crypto';
import {
  bearer,
  createActiveUnit,
  createTestContext,
  inviteAndLogin,
  loginToken,
  onboard,
  PASSWORD,
  TestContext,
  Tenant,
  uniqueEmail,
} from './helpers/app';

describe('Usuários, convites, status, vínculos e MFA (API + PostgreSQL)', () => {
  let ctx: TestContext;
  let t: Tenant;

  beforeAll(async () => {
    ctx = await createTestContext();
    t = await onboard(ctx, 'acesso');
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const admin = () => bearer(t.adminToken);
  const invite = (extra: Record<string, unknown> = {}) =>
    ctx
      .http()
      .post('/users/invite')
      .set(admin())
      .send({
        email: uniqueEmail('u'),
        name: 'Usuário Teste',
        role: 'RECEPTION',
        ...extra,
      });

  describe('convite', () => {
    it('convida: usuário nasce Convidado, token só em hash no banco, não consegue entrar antes do aceite', async () => {
      const email = uniqueEmail('conv');
      const res = await invite({ email });
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('INVITED');
      const row = await ctx.prisma.invite.findFirstOrThrow({
        where: { userId: res.body.userId },
      });
      expect(row.tokenHash).not.toContain(res.body.invite.token);
      expect(row.tokenHash).toHaveLength(64);
      const early = await ctx
        .http()
        .post('/auth/login')
        .send({ email, password: PASSWORD });
      expect(early.status).toBe(401);
    });

    it('aceite ativa o usuário; o token não pode ser reutilizado', async () => {
      const res = await invite();
      const ok = await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: res.body.invite.token, password: PASSWORD });
      expect(ok.status).toBe(200);
      const user = await ctx.prisma.user.findUniqueOrThrow({
        where: { id: res.body.userId },
      });
      expect(user.status).toBe('ACTIVE');
      const again = await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: res.body.invite.token, password: PASSWORD });
      expect(again.status).toBe(422);
    });

    it('rejeita token inválido, senha fraca, convite expirado e revogado', async () => {
      const bad = await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: 'x'.repeat(40), password: PASSWORD });
      expect(bad.status).toBe(422);
      const res = await invite();
      const weak = await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: res.body.invite.token, password: 'curta' });
      expect(weak.status).toBe(400);
      const weak2 = await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: res.body.invite.token, password: 'somenteletrasaqui' });
      expect(weak2.status).toBe(422);
      await ctx.prisma.invite.updateMany({
        where: { userId: res.body.userId },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      const expired = await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: res.body.invite.token, password: PASSWORD });
      expect(expired.status).toBe(422);
      const resent = await ctx
        .http()
        .post(`/users/${res.body.userId}/resend-invite`)
        .set(admin());
      expect(resent.status).toBe(200);
      expect(resent.body.invite.token).not.toBe(res.body.invite.token);
      const fresh = await ctx
        .http()
        .post('/auth/invites/accept')
        .send({ token: resent.body.invite.token, password: PASSWORD });
      expect(fresh.status).toBe(200);
      const noResend = await ctx
        .http()
        .post(`/users/${res.body.userId}/resend-invite`)
        .set(admin());
      expect(noResend.status).toBe(409);
    });

    it('e-mail duplicado devolve 409; gestor de unidade sem unidade e vigência inválida devolvem 422', async () => {
      const email = uniqueEmail('dupmail');
      expect((await invite({ email })).status).toBe(201);
      expect((await invite({ email })).status).toBe(409);
      expect((await invite({ role: 'UNIT_MANAGER' })).status).toBe(422);
      expect(
        (
          await invite({
            startsAt: '2026-06-02T00:00:00Z',
            endsAt: '2026-06-01T00:00:00Z',
          })
        ).status,
      ).toBe(422);
      expect((await invite({ role: 'PLATFORM_ADMIN' })).status).toBe(400);
    });

    it('só administrador convida (recepção recebe 403)', async () => {
      const rec = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      const res = await ctx
        .http()
        .post('/users/invite')
        .set(bearer(rec.token))
        .send({ email: uniqueEmail('z'), name: 'Zz', role: 'RECEPTION' });
      expect(res.status).toBe(403);
    });
  });

  describe('status do usuário', () => {
    it('bloqueio impede novos acessos imediatamente, mesmo com token válido; reativação restaura', async () => {
      const u = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        200,
      );
      const noReason = await ctx
        .http()
        .post(`/users/${u.userId}/status`)
        .set(admin())
        .send({ to: 'BLOCKED' });
      expect(noReason.status).toBe(422);
      const blocked = await ctx
        .http()
        .post(`/users/${u.userId}/status`)
        .set(admin())
        .send({ to: 'BLOCKED', reason: 'Suspeita' });
      expect(blocked.body.status).toBe('BLOCKED');
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        401,
      );
      expect(
        (
          await ctx
            .http()
            .post('/auth/login')
            .send({ email: u.email, password: PASSWORD })
        ).status,
      ).toBe(401);
      const active = await ctx
        .http()
        .post(`/users/${u.userId}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(active.body.status).toBe('ACTIVE');
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        200,
      );
      const history = await ctx
        .http()
        .get(`/users/${u.userId}/history`)
        .set(admin());
      expect(history.body.map((h: any) => h.toStatus)).toEqual(
        expect.arrayContaining(['INVITED', 'ACTIVE', 'BLOCKED']),
      );
    });

    it('encerrar encerra vínculos; encerrado não volta; convidado não é ativado manualmente', async () => {
      const u = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      await ctx
        .http()
        .post(`/users/${u.userId}/status`)
        .set(admin())
        .send({ to: 'CLOSED', reason: 'Desligamento' });
      const memberships = await ctx.prisma.membership.findMany({
        where: { userId: u.userId },
      });
      expect(memberships.every((m) => m.status === 'ENDED')).toBe(true);
      const back = await ctx
        .http()
        .post(`/users/${u.userId}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(back.status).toBe(422);
      const invited = await invite();
      const manual = await ctx
        .http()
        .post(`/users/${invited.body.userId}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(manual.status).toBe(422);
    });

    it('impede auto-bloqueio e preserva ao menos um administrador ativo', async () => {
      const solo = await onboard(ctx, 'ultimo');
      const soloAuth = bearer(solo.adminToken);
      const self = await ctx
        .http()
        .post(`/users/${solo.adminId}/status`)
        .set(soloAuth)
        .send({ to: 'BLOCKED', reason: 'teste' });
      expect(self.status).toBe(409);
      const own = await ctx.prisma.membership.findFirstOrThrow({
        where: { userId: solo.adminId },
      });
      const endOwn = await ctx
        .http()
        .patch(`/memberships/${own.id}`)
        .set(soloAuth)
        .send({ status: 'ENDED' });
      expect(endOwn.status).toBe(409);

      const second = await inviteAndLogin(ctx, solo.adminToken, 'ORG_ADMIN');
      const blockFirst = await ctx
        .http()
        .post(`/users/${solo.adminId}/status`)
        .set(bearer(second.token))
        .send({ to: 'BLOCKED', reason: 'Rotatividade' });
      expect(blockFirst.status).toBe(200);
      const secondOwn = await ctx.prisma.membership.findFirstOrThrow({
        where: { userId: second.userId },
      });
      const endLast = await ctx
        .http()
        .patch(`/memberships/${secondOwn.id}`)
        .set(bearer(second.token))
        .send({ status: 'ENDED' });
      expect(endLast.status).toBe(409);
      expect(
        (
          await ctx.prisma.membership.findUniqueOrThrow({
            where: { id: secondOwn.id },
          })
        ).status,
      ).toBe('ACTIVE');
    });
  });

  describe('vínculos: papel, unidade e vigência', () => {
    it('vínculo vencido ou futuro não concede acesso; ajuste de vigência vale na próxima requisição', async () => {
      const unit = await createActiveUnit(ctx, t.adminToken, 'VIG-1');
      const u = await inviteAndLogin(ctx, t.adminToken, 'UNIT_MANAGER', unit);
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        200,
      );
      const membership = await ctx.prisma.membership.findFirstOrThrow({
        where: { userId: u.userId },
      });
      await ctx.prisma.membership.update({
        where: { id: membership.id },
        data: { endsAt: new Date(Date.now() - 1000) },
      });
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        403,
      );
      await ctx.prisma.membership.update({
        where: { id: membership.id },
        data: { endsAt: null, startsAt: new Date(Date.now() + 3_600_000) },
      });
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        403,
      );
    });

    it('suspender/encerrar vínculo pela API remove o acesso; novo vínculo concede o papel', async () => {
      const unit = await createActiveUnit(ctx, t.adminToken, 'VIG-2');
      const u = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      const membership = await ctx.prisma.membership.findFirstOrThrow({
        where: { userId: u.userId },
      });
      const suspended = await ctx
        .http()
        .patch(`/memberships/${membership.id}`)
        .set(admin())
        .send({ status: 'SUSPENDED' });
      expect(suspended.status).toBe(200);
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        403,
      );
      const added = await ctx
        .http()
        .post(`/users/${u.userId}/memberships`)
        .set(admin())
        .send({ role: 'UNIT_MANAGER', unitId: unit });
      expect(added.status).toBe(201);
      expect((await ctx.http().get('/units').set(bearer(u.token))).status).toBe(
        200,
      );
      const ended = await ctx
        .http()
        .patch(
          `/memberships/${added.body.memberships.find((m: any) => m.role === 'UNIT_MANAGER').id}`,
        )
        .set(admin())
        .send({ status: 'ENDED' });
      expect(ended.status).toBe(200);
      expect(
        (
          await ctx
            .http()
            .patch(`/memberships/${membership.id}`)
            .set(admin())
            .send({ status: 'ACTIVE' })
        ).status,
      ).toBe(200);
    });
  });

  describe('login, bloqueio por tentativas e MFA', () => {
    it('bloqueia temporariamente após 5 senhas erradas', async () => {
      const u = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      for (let i = 0; i < 5; i++) {
        await ctx
          .http()
          .post('/auth/login')
          .send({ email: u.email, password: 'errada-12345' });
      }
      const locked = await ctx
        .http()
        .post('/auth/login')
        .send({ email: u.email, password: PASSWORD });
      expect(locked.status).toBe(401);
    });

    it('MFA: setup → habilitar com código → login exige código → ação crítica exige código', async () => {
      const u = await inviteAndLogin(ctx, t.adminToken, 'ORG_ADMIN');
      const auth = bearer(u.token);
      const setup = await ctx.http().post('/auth/mfa/setup').set(auth);
      expect(setup.status).toBe(201);
      expect(setup.body.otpauthUri).toContain('otpauth://totp/');
      const stored = await ctx.prisma.user.findUniqueOrThrow({
        where: { id: u.userId },
      });
      expect(stored.mfaSecret).not.toContain(setup.body.secret);
      expect(decryptSecret(stored.mfaSecret!)).toBe(setup.body.secret);
      expect(
        (
          await ctx
            .http()
            .post('/auth/mfa/enable')
            .set(auth)
            .send({ code: '000000' })
        ).status,
      ).toBe(422);
      expect(
        (
          await ctx
            .http()
            .post('/auth/mfa/enable')
            .set(auth)
            .send({ code: totpCode(setup.body.secret) })
        ).status,
      ).toBe(204);

      const noCode = await ctx
        .http()
        .post('/auth/login')
        .send({ email: u.email, password: PASSWORD });
      expect(noCode.status).toBe(401);
      expect(noCode.body.error).toBe('MfaRequiredError');
      const wrong = await ctx
        .http()
        .post('/auth/login')
        .send({ email: u.email, password: PASSWORD, mfaCode: '111111' });
      expect(wrong.status).toBe(401);
      const token = await import('./helpers/app').then((m) =>
        m.loginToken(ctx.http, u.email, PASSWORD, totpCode(setup.body.secret)),
      );

      const target = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      const blockedNoMfa = await ctx
        .http()
        .post(`/users/${target.userId}/status`)
        .set(bearer(token))
        .send({ to: 'BLOCKED', reason: 'teste mfa' });
      expect(blockedNoMfa.status).toBe(403);
      expect(
        (
          await ctx.prisma.user.findUniqueOrThrow({
            where: { id: target.userId },
          })
        ).status,
      ).toBe('ACTIVE');
      const blockedMfa = await ctx
        .http()
        .post(`/users/${target.userId}/status`)
        .set(bearer(token))
        .set('x-mfa-code', totpCode(setup.body.secret))
        .send({ to: 'BLOCKED', reason: 'teste mfa' });
      expect(blockedMfa.status).toBe(200);
      expect(generateTotpSecret()).toHaveLength(32);
    });

    it('SSO: não configurado devolve 501 e nenhum acesso é concedido por fallback', async () => {
      const providers = await ctx.http().get('/auth/sso/providers');
      expect(providers.body[0]).toEqual({
        name: 'oidc',
        protocol: 'OIDC',
        configured: false,
      });
      const start = await ctx.http().get('/auth/sso/start');
      expect(start.status).toBe(501);
    });

    it('/auth/me devolve papéis, permissões efetivas e marca da organização', async () => {
      const me = await ctx.http().get('/auth/me').set(admin());
      expect(me.body.permissions).toContain('unit:write');
      expect(me.body.permissions).not.toContain('tenant:provision');
      expect(me.body.organization.currency).toBe('BRL');
      expect(JSON.stringify(me.body)).not.toMatch(/passwordHash|mfaSecret/);
    });
  });
});
