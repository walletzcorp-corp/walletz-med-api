import {
  bearer,
  createActiveUnit,
  createTestContext,
  inviteAndLogin,
  onboard,
  TestContext,
  Tenant,
} from './helpers/app';

describe('Acesso de suporte temporário e suspensão de tenant (API + PostgreSQL)', () => {
  let ctx: TestContext;
  let t: Tenant;
  const hours = (n: number) =>
    new Date(Date.now() + n * 3_600_000).toISOString();

  beforeAll(async () => {
    ctx = await createTestContext();
    t = await onboard(ctx, 'suporte');
    await createActiveUnit(ctx, t.adminToken, 'SUP-1');
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const platform = () => bearer(ctx.platformToken);
  const admin = () => bearer(t.adminToken);

  it('plataforma não lê dados de negócio do cliente sem acesso aprovado', async () => {
    expect((await ctx.http().get('/units').set(platform())).status).toBe(403);
    expect((await ctx.http().get('/users').set(platform())).status).toBe(403);
    expect((await ctx.http().get('/audit').set(platform())).status).toBe(403);
  });

  it('fluxo: solicitar → aprovar → sessão somente leitura com e-mail mascarado → revogar derruba a sessão', async () => {
    const requested = await ctx
      .http()
      .post('/support-access')
      .set(platform())
      .send({
        tenantId: t.tenantId,
        reason: 'Chamado 123: erro ao listar',
        endsAt: hours(2),
      });
    expect(requested.status).toBe(201);
    const id = requested.body.id;
    expect(
      (await ctx.http().post(`/support-access/${id}/session`).set(platform()))
        .status,
    ).toBe(404);
    expect(
      (await ctx.http().post(`/support-access/${id}/approve`).set(admin())).body
        .status,
    ).toBe('APPROVED');

    const session = await ctx
      .http()
      .post(`/support-access/${id}/session`)
      .set(platform());
    expect(session.status).toBe(200);
    const sup = bearer(session.body.accessToken);
    const units = await ctx.http().get('/units').set(sup);
    expect(units.status).toBe(200);
    expect(
      units.body.data.every((u: any) => u.organizationId === t.orgId),
    ).toBe(true);
    const users = await ctx.http().get('/users').set(sup);
    expect(users.body.data.every((u: any) => /^.\*\*\*@/.test(u.email))).toBe(
      true,
    );
    expect(
      (
        await ctx
          .http()
          .post('/units')
          .set(sup)
          .send({ code: 'SUP-X', name: 'Xx' })
      ).status,
    ).toBe(403);
    expect((await ctx.http().get('/audit').set(sup)).status).toBe(403);
    expect(
      (
        await ctx
          .http()
          .post('/users/invite')
          .set(sup)
          .send({ email: 'a@b.test', name: 'Ab', role: 'ORG_ADMIN' })
      ).status,
    ).toBe(403);

    const log = await ctx.prisma.audit.findMany({
      where: { tenantId: t.tenantId, action: { startsWith: 'SUPPORT_' } },
    });
    expect(log.map((e) => e.action)).toEqual(
      expect.arrayContaining([
        'SUPPORT_ACCESS_REQUESTED',
        'SUPPORT_ACCESS_APPROVED',
        'SUPPORT_SESSION_OPENED',
      ]),
    );
    expect(
      log.find((e) => e.action === 'SUPPORT_SESSION_OPENED')?.actorType,
    ).toBe('SUPPORT');

    expect(
      (await ctx.http().post(`/support-access/${id}/revoke`).set(admin())).body
        .status,
    ).toBe('REVOKED');
    expect((await ctx.http().get('/units').set(sup)).status).toBe(401);
    expect(
      (await ctx.http().post(`/support-access/${id}/session`).set(platform()))
        .status,
    ).toBe(404);
  });

  it('expira automaticamente ao fim da janela, sem ação manual', async () => {
    const requested = await ctx
      .http()
      .post('/support-access')
      .set(platform())
      .send({
        tenantId: t.tenantId,
        reason: 'Janela curta de teste',
        endsAt: hours(1),
      });
    await ctx
      .http()
      .post(`/support-access/${requested.body.id}/approve`)
      .set(admin());
    const session = await ctx
      .http()
      .post(`/support-access/${requested.body.id}/session`)
      .set(platform());
    const sup = bearer(session.body.accessToken);
    expect((await ctx.http().get('/units').set(sup)).status).toBe(200);
    await ctx.prisma.supportAccess.update({
      where: { id: requested.body.id },
      data: { endsAt: new Date(Date.now() - 1000) },
    });
    expect((await ctx.http().get('/units').set(sup)).status).toBe(401);
  });

  it('valida janela (máx. 8h), motivo e tenant; só a organização alvo aprova', async () => {
    const send = (body: object) =>
      ctx
        .http()
        .post('/support-access')
        .set(platform())
        .send({
          tenantId: t.tenantId,
          reason: 'Motivo válido',
          endsAt: hours(1),
          ...body,
        });
    expect((await send({ endsAt: hours(9) })).status).toBe(422);
    expect((await send({ endsAt: hours(-1) })).status).toBe(422);
    expect((await send({ reason: 'x' })).status).toBe(400);
    expect(
      (await send({ tenantId: '00000000-0000-4000-8000-000000000000' })).status,
    ).toBe(404);
    const created = await send({});
    const other = await onboard(ctx, 'suporte-outro');
    expect(
      (
        await ctx
          .http()
          .post(`/support-access/${created.body.id}/approve`)
          .set(bearer(other.adminToken))
      ).status,
    ).toBe(404);
    expect(
      (
        await ctx
          .http()
          .post(`/support-access/${created.body.id}/approve`)
          .set(platform())
      ).status,
    ).toBe(403);
    const rec = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
    expect(
      (
        await ctx
          .http()
          .post(`/support-access/${created.body.id}/approve`)
          .set(bearer(rec.token))
      ).status,
    ).toBe(403);
    expect(
      (
        await ctx
          .http()
          .post(`/support-access/${created.body.id}/reject`)
          .set(admin())
      ).body.status,
    ).toBe('REJECTED');
    expect(
      (
        await ctx
          .http()
          .post(`/support-access/${created.body.id}/approve`)
          .set(admin())
      ).status,
    ).toBe(409);
  });

  it('suspender o tenant bloqueia o acesso de todos os seus usuários; reativar restaura', async () => {
    const other = await onboard(ctx, 'suspenso');
    expect(
      (await ctx.http().get('/units').set(bearer(other.adminToken))).status,
    ).toBe(200);
    const suspended = await ctx
      .http()
      .patch(`/tenants/${other.tenantId}/status`)
      .set(platform())
      .send({ status: 'SUSPENDED', reason: 'Contrato encerrado' });
    expect(suspended.status).toBe(200);
    expect(
      (await ctx.http().get('/units').set(bearer(other.adminToken))).status,
    ).toBe(401);
    expect(
      (
        await ctx
          .http()
          .patch(`/tenants/${other.tenantId}/status`)
          .set(bearer(other.adminToken))
          .send({ status: 'ACTIVE', reason: 'tentativa' })
      ).status,
    ).toBe(401);
    await ctx
      .http()
      .patch(`/tenants/${other.tenantId}/status`)
      .set(platform())
      .send({ status: 'ACTIVE', reason: 'Regularizado' });
    expect(
      (await ctx.http().get('/units').set(bearer(other.adminToken))).status,
    ).toBe(200);
    const listed = await ctx.http().get('/tenants').set(platform());
    expect(listed.body.some((x: any) => x.tenantId === other.tenantId)).toBe(
      true,
    );
    expect(JSON.stringify(listed.body)).not.toMatch(
      /units|users|professional/i,
    );
  });
});
