import {
  bearer,
  createActiveUnit,
  createTestContext,
  inviteAndLogin,
  onboard,
  PASSWORD,
  TestContext,
  Tenant,
} from './helpers/app';

describe('Auditoria administrativa (API + PostgreSQL)', () => {
  let ctx: TestContext;
  let t: Tenant;
  let unitId: string;

  beforeAll(async () => {
    ctx = await createTestContext();
    t = await onboard(ctx, 'audit');
    unitId = await createActiveUnit(ctx, t.adminToken, 'AUD-1');
    await ctx
      .http()
      .post('/units/' + unitId + '/status')
      .set(bearer(t.adminToken))
      .send({ to: 'BLOQUEADA', reason: 'Manutenção' });
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const events = async (query = '') =>
    (await ctx.http().get(`/audit?limit=100${query}`).set(bearer(t.adminToken)))
      .body.data as any[];

  it('ações relevantes geram evento com os campos mínimos exigidos', async () => {
    const all = await events();
    const actions = all.map((e) => e.action);
    expect(actions).toEqual(
      expect.arrayContaining([
        'ORGANIZATION_CREATED',
        'ORGANIZATION_STATUS_CHANGED',
        'UNIT_CREATED',
        'UNIT_STATUS_CHANGED',
        'LOGIN',
        'INVITE_ACCEPTED',
      ]),
    );
    const blocked = all.find(
      (e) =>
        e.action === 'UNIT_STATUS_CHANGED' && e.changes?.to === 'BLOQUEADA',
    );
    expect(blocked).toMatchObject({
      tenantId: t.tenantId,
      unitId,
      actor: t.adminId,
      actorType: 'USER',
      actorRole: 'ORG_ADMIN',
      result: 'SUCCESS',
      object: `Unit:${unitId}`,
    });
    expect(blocked.eventId).toMatch(/^[0-9a-f-]{36}$/);
    expect(blocked.correlationId).toBeTruthy();
    expect(blocked.origin).toContain('POST /units/');
    expect(new Date(blocked.occurredAt).toString()).not.toBe('Invalid Date');
    expect(blocked.changes.reason).toBe('Manutenção');
  });

  it('correlation_id informado pelo cliente é propagado ao evento e à resposta', async () => {
    const res = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .set('x-correlation-id', 'corr-teste-123')
      .send({ code: 'AUD-2', name: 'Auditada' });
    expect(res.headers['x-correlation-id']).toBe('corr-teste-123');
    const created = (await events('&action=UNIT_CREATED')).find(
      (e) => e.correlationId === 'corr-teste-123',
    );
    expect(created).toBeDefined();
  });

  it('negações de acesso são auditadas com resultado DENIED', async () => {
    const rec = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
    await ctx
      .http()
      .post('/units')
      .set(bearer(rec.token))
      .send({ code: 'NEG-1', name: 'Negada' });
    const denied = (await events('&action=ACCESS_DENIED')).filter(
      (e) => e.actor === rec.userId,
    );
    expect(denied.length).toBeGreaterThan(0);
    expect(denied[0].result).toBe('DENIED');
    expect(denied[0].actorRole).toBe('RECEPTION');
  });

  it('falhas de login são auditadas sem expor a senha tentada', async () => {
    await ctx
      .http()
      .post('/auth/login')
      .send({ email: t.adminEmail, password: 'SenhaSecreta-ERRADA-999' });
    const all = await events('&action=LOGIN');
    expect(all.some((e) => e.result === 'FAILURE')).toBe(true);
    expect(JSON.stringify(all)).not.toContain('SenhaSecreta-ERRADA-999');
  });

  it('nenhum evento contém senha, token, hash ou segredo', async () => {
    await inviteAndLogin(ctx, t.adminToken, 'ORG_ADMIN');
    const rows = await ctx.prisma.audit.findMany({
      where: { tenantId: t.tenantId },
    });
    const text = JSON.stringify(rows);
    expect(text).not.toContain(PASSWORD);
    expect(text).not.toMatch(
      /passwordHash|mfaSecret|tokenHash|accessToken|\$2[aby]\$/,
    );
    const invites = await ctx.prisma.invite.findMany({
      where: { tenantId: t.tenantId },
    });
    for (const invite of invites) {
      expect(text).not.toContain(invite.tokenHash);
    }
  });

  it('eventos de sistema/bootstrap declaram o tipo de ator quando actor_id é nulo', async () => {
    const platform = await ctx.prisma.audit.findFirstOrThrow({
      where: { action: 'PLATFORM_BOOTSTRAP' },
    });
    expect(platform.actor).toBeNull();
    expect(platform.actorType).toBe('BOOTSTRAP');
    const nulls = await ctx.prisma.audit.findMany({ where: { actor: null } });
    expect(
      nulls.every((e) => ['SYSTEM', 'BOOTSTRAP'].includes(e.actorType)),
    ).toBe(true);
  });

  it('a interface comum não edita nem apaga eventos (sem rotas de escrita)', async () => {
    const id = (await events())[0].eventId;
    for (const method of ['patch', 'put', 'delete', 'post'] as const) {
      const res = await ctx
        .http()
        [method](`/audit/${id}`)
        .set(bearer(t.adminToken))
        .send({ result: 'x' });
      expect(res.status).toBe(404);
    }
    expect(
      (
        await ctx
          .http()
          .post('/audit')
          .set(bearer(t.adminToken))
          .send({ action: 'X' })
      ).status,
    ).toBe(404);
  });

  it('o banco recusa UPDATE e DELETE em audit_event e status_history (append-only)', async () => {
    const event = await ctx.prisma.audit.findFirstOrThrow({
      where: { tenantId: t.tenantId },
    });
    await expect(
      ctx.prisma.audit.update({
        where: { eventId: event.eventId },
        data: { result: 'ALTERADO' },
      }),
    ).rejects.toThrow(/append-only/);
    await expect(
      ctx.prisma.audit.delete({ where: { eventId: event.eventId } }),
    ).rejects.toThrow(/append-only/);
    const history = await ctx.prisma.statusHistory.findFirstOrThrow({
      where: { tenantId: t.tenantId },
    });
    await expect(
      ctx.prisma.statusHistory.delete({ where: { id: history.id } }),
    ).rejects.toThrow(/append-only/);
  });

  it('somente quem tem audit:read consulta; filtros por ação e período funcionam', async () => {
    const rec = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
    expect((await ctx.http().get('/audit').set(bearer(rec.token))).status).toBe(
      403,
    );
    const auditor = await inviteAndLogin(ctx, t.adminToken, 'AUDITOR');
    expect(
      (await ctx.http().get('/audit').set(bearer(auditor.token))).status,
    ).toBe(200);
    const future = new Date(Date.now() + 86_400_000).toISOString();
    const none = await ctx
      .http()
      .get(`/audit?from=${encodeURIComponent(future)}`)
      .set(bearer(auditor.token));
    expect(none.body.data).toHaveLength(0);
    expect(
      (await events('&action=UNIT_')).every((e) => e.action.includes('UNIT_')),
    ).toBe(true);
  });

  it('eventos de domínio (outbox) carregam tenant_id e correlation_id', async () => {
    const outbox = await ctx.prisma.domainEvent.findMany({
      where: { tenantId: t.tenantId },
    });
    const types = outbox.map((e) => e.type);
    expect(types).toEqual(
      expect.arrayContaining([
        'organization.created',
        'organization.status_changed',
        'unit.created',
        'unit.activated',
        'unit.blocked',
        'membership.changed',
      ]),
    );
    expect(
      outbox.every(
        (e) => e.tenantId === t.tenantId && e.correlationId.length > 0,
      ),
    ).toBe(true);
  });
});
