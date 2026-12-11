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
      (await ctx.http().post('/units').set(sup).send({ name: 'Xx' })).status,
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

  describe('modo suporte com alteração de cadastros (accessMode WRITE)', () => {
    /** Solicita, aprova e abre uma sessão de suporte no modo informado para o tenant. */
    const openSession = async (
      tenant: Tenant,
      accessMode?: 'READ' | 'WRITE',
    ) => {
      const requested = await ctx
        .http()
        .post('/support-access')
        .set(platform())
        .send({
          tenantId: tenant.tenantId,
          reason: 'Chamado 456: ajustar cadastros',
          endsAt: hours(2),
          accessMode,
        });
      expect(requested.status).toBe(201);
      await ctx
        .http()
        .post(`/support-access/${requested.body.id}/approve`)
        .set(bearer(tenant.adminToken));
      const session = await ctx
        .http()
        .post(`/support-access/${requested.body.id}/session`)
        .set(platform());
      expect(session.status).toBe(200);
      return {
        id: requested.body.id as string,
        token: session.body.accessToken as string,
      };
    };

    it('só altera cadastros se a organização aprovar o modo WRITE; o padrão continua somente leitura', async () => {
      const readOnly = await openSession(t);
      const res = await ctx
        .http()
        .post('/units')
        .set(bearer(readOnly.token))
        .send({ name: 'Nao deve criar' });
      expect(res.status).toBe(403);
      const invalid = await ctx
        .http()
        .post('/support-access')
        .set(platform())
        .send({
          tenantId: t.tenantId,
          reason: 'Chamado 457',
          endsAt: hours(1),
          accessMode: 'ADMIN',
        });
      expect(invalid.status).toBe(400);
      const listed = await ctx.http().get('/support-access').set(admin());
      expect(
        listed.body.find((x: any) => x.id === readOnly.id).accessMode,
      ).toBe('READ');
    });

    it('altera unidades, profissionais, recursos e catálogo, auditando o administrador real', async () => {
      const other = await onboard(ctx, 'suporte-b');
      const otherUnit = await createActiveUnit(ctx, other.adminToken, 'SUP-B');
      const { id, token } = await openSession(t, 'WRITE');
      const sup = bearer(token);

      const me = await ctx.http().get('/auth/me').set(sup);
      expect(me.body.supportSession).toBe(true);
      expect(me.body.supportMode).toBe('WRITE');
      expect(me.body.organization.id).toBe(t.orgId);
      expect(
        me.body.permissions.filter((p: string) => p.startsWith('patient:')),
      ).toEqual([]);

      const unit = await ctx
        .http()
        .post('/units')
        .set(sup)
        .send({ name: 'Criada pelo suporte' });
      expect(unit.status).toBe(201);
      const renamed = await ctx
        .http()
        .patch(`/units/${unit.body.id}`)
        .set(sup)
        .send({
          rowVersion: unit.body.rowVersion,
          name: 'Renomeada pelo suporte',
        });
      expect(renamed.status).toBe(200);
      const resource = await ctx.http().post('/resources').set(sup).send({
        unitId: unit.body.id,
        type: 'ROOM',
        name: 'Sala S',
        capacity: 1,
      });
      expect(resource.status).toBe(201);
      const service = await ctx
        .http()
        .post('/catalog/services')
        .set(sup)
        .send({ kind: 'SERVICE', name: 'Consulta S', durationMinutes: 20 });
      expect(service.status).toBe(201);
      const professional = await ctx
        .http()
        .post('/professionals')
        .set(sup)
        .send({
          name: 'Dra. Suporte',
          councilType: 'CRM',
          councilUf: 'SP',
          councilNumber: '987654',
        });
      expect(professional.status).toBe(201);

      const platformUser = await ctx.prisma.user.findFirstOrThrow({
        where: { email: 'platform@walletz.test' },
      });
      const event = await ctx.prisma.audit.findFirstOrThrow({
        where: { tenantId: t.tenantId, action: 'UNIT_CREATED' },
        orderBy: { occurredAt: 'desc' },
      });
      expect(event.actor).toBe(platformUser.id);
      expect(event.actorType).toBe('SUPPORT');
      expect(event.actorRole).toBe('SUPPORT_EDITOR');
      expect(event.origin).toContain(`support_access=${id}`);
      const clientUsers = await ctx.prisma.user.findMany({
        where: { tenantId: t.tenantId },
        select: { id: true },
      });
      expect(clientUsers.map((u) => u.id)).not.toContain(event.actor);

      // Isolamento: só enxerga e altera dados do tenant do acesso.
      const list = await ctx.http().get('/units').set(sup);
      expect(
        list.body.data.every((u: any) => u.organizationId === t.orgId),
      ).toBe(true);
      expect(
        (await ctx.http().get(`/units/${otherUnit}`).set(sup)).status,
      ).toBe(404);
      expect(
        (
          await ctx
            .http()
            .patch(`/units/${otherUnit}`)
            .set(sup)
            .send({ rowVersion: 1, name: 'Invasao' })
        ).status,
      ).toBe(404);
    });

    it('mesmo com WRITE: sem usuários, acessos, organização, auditoria nem dados clínicos', async () => {
      const { token } = await openSession(t, 'WRITE');
      const sup = bearer(token);
      const denied = [
        ctx
          .http()
          .post('/users/invite')
          .set(sup)
          .send({ email: 'x@y.test', name: 'Xx', role: 'ORG_ADMIN' }),
        ctx.http().get('/audit').set(sup),
        ctx
          .http()
          .post('/organization/status')
          .set(sup)
          .send({ to: 'SUSPENDED', reason: 'x' }),
        ctx
          .http()
          .patch('/organization')
          .set(sup)
          .send({ rowVersion: 1, tradeName: 'Invasao' }),
        ctx.http().get('/patients').set(sup),
        ctx.http().post('/patients').set(sup).send({ name: 'Paciente' }),
        ctx.http().get('/support-access').set(sup),
      ];
      for (const res of await Promise.all(denied)) {
        expect(res.status).toBe(403);
      }
    });

    it('revogação encerra a sessão com alteração imediatamente', async () => {
      const { id, token } = await openSession(t, 'WRITE');
      await ctx.http().post(`/support-access/${id}/revoke`).set(admin());
      const res = await ctx
        .http()
        .post('/units')
        .set(bearer(token))
        .send({ name: 'Depois de revogar' });
      expect(res.status).toBe(401);
    });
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
    expect(JSON.stringify(listed.body)).not.toMatch(/"users"|professional/i);
  });
});
