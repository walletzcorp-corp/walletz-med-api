import {
  bearer,
  createActiveUnit,
  createTestContext,
  inviteAndLogin,
  onboard,
  TestContext,
  Tenant,
  uniqueEmail,
} from './helpers/app';

/**
 * Teste negativo de isolamento: autenticado no tenant A, tenta ler, alterar e associar
 * dados do tenant B usando IDs reais e conhecidos de B.
 */
describe('Isolamento multi-tenant (A tenta acessar B)', () => {
  let ctx: TestContext;
  let a: Tenant;
  let b: Tenant;
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    ctx = await createTestContext();
    a = await onboard(ctx, 'iso-a');
    b = await onboard(ctx, 'iso-b');
    const tb = bearer(b.adminToken);
    ids.unit = await createActiveUnit(ctx, b.adminToken, 'B-UNIT');
    const spec = await ctx
      .http()
      .post('/specialties')
      .set(tb)
      .send({ code: 'CARDIO', name: 'Cardiologia' });
    ids.specialty = spec.body.id;
    const prof = await ctx
      .http()
      .post('/professionals')
      .set(tb)
      .send({
        name: 'Dr. B',
        councilType: 'CRM',
        councilNumber: '1234',
        councilUf: 'SP',
        specialtyIds: [ids.specialty],
      });
    ids.professional = prof.body.id;
    const link = await ctx
      .http()
      .post(`/professionals/${ids.professional}/links`)
      .set(tb)
      .send({
        unitId: ids.unit,
        function: 'Médico',
        startsAt: new Date(Date.now() - 1000).toISOString(),
      });
    ids.link = link.body.id;
    const res = await ctx.http().post('/resources').set(tb).send({
      unitId: ids.unit,
      code: 'SALA-1',
      type: 'ROOM',
      name: 'Sala 1',
      capacity: 1,
    });
    ids.resource = res.body.id;
    const svc = await ctx.http().post('/catalog/services').set(tb).send({
      code: 'CONS',
      kind: 'SERVICE',
      name: 'Consulta',
      durationMinutes: 30,
    });
    ids.service = svc.body.id;
    ids.user = (await inviteAndLogin(ctx, b.adminToken, 'RECEPTION')).userId;
    ids.membership = (
      await ctx.prisma.membership.findFirstOrThrow({
        where: { userId: ids.user },
      })
    ).id;
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const ta = () => bearer(a.adminToken);

  it('leitura por ID de outro tenant responde 404 (igual a um ID inexistente)', async () => {
    const paths = [
      `/units/${ids.unit}`,
      `/units/${ids.unit}/history`,
      `/users/${ids.user}`,
      `/users/${ids.user}/history`,
      `/professionals/${ids.professional}`,
      `/professionals/${ids.professional}/links`,
      `/resources/${ids.resource}`,
      `/catalog/services/${ids.service}`,
    ];
    const missing = await ctx
      .http()
      .get('/units/00000000-0000-4000-8000-000000000000')
      .set(ta());
    for (const path of paths) {
      const res = await ctx.http().get(path).set(ta());
      expect(res.status).toBe(404);
      expect(res.body.message.replace(/ .*/, '')).toBeDefined();
      expect(JSON.stringify(res.body)).not.toContain('B-UNIT');
    }
    expect(missing.status).toBe(404);
  });

  it('escrita em registros de outro tenant é negada e nada muda', async () => {
    const attempts = [
      ctx
        .http()
        .patch(`/units/${ids.unit}`)
        .set(ta())
        .send({ rowVersion: 2, name: 'Invadida' }),
      ctx
        .http()
        .post(`/units/${ids.unit}/status`)
        .set(ta())
        .send({ to: 'BLOQUEADA', reason: 'ataque' }),
      ctx
        .http()
        .post(`/users/${ids.user}/status`)
        .set(ta())
        .send({ to: 'BLOCKED', reason: 'ataque' }),
      ctx
        .http()
        .patch(`/professionals/${ids.professional}`)
        .set(ta())
        .send({ rowVersion: 1, name: 'Invadido' }),
      ctx
        .http()
        .post(`/links/${ids.link}/status`)
        .set(ta())
        .send({ to: 'ENDED', reason: 'ataque' }),
      ctx
        .http()
        .patch(`/resources/${ids.resource}`)
        .set(ta())
        .send({ rowVersion: 1, name: 'Invadida' }),
      ctx
        .http()
        .post(`/resources/${ids.resource}/status`)
        .set(ta())
        .send({ to: 'INACTIVE', reason: 'ataque' }),
      ctx
        .http()
        .patch(`/catalog/services/${ids.service}`)
        .set(ta())
        .send({ name: 'Invadido' }),
      ctx.http().post(`/catalog/services/${ids.service}/approve`).set(ta()),
      ctx
        .http()
        .patch(`/memberships/${ids.membership}`)
        .set(ta())
        .send({ status: 'ENDED' }),
      ctx.http().post(`/users/${ids.user}/resend-invite`).set(ta()),
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.status).toBe(404);
    }
    const unit = await ctx.prisma.unit.findUniqueOrThrow({
      where: { id: ids.unit },
    });
    expect(unit.name).toBe('Unidade B-UNIT');
    expect(unit.status).toBe('ATIVA');
    const user = await ctx.prisma.user.findUniqueOrThrow({
      where: { id: ids.user },
    });
    expect(user.status).toBe('ACTIVE');
  });

  it('não é possível ASSOCIAR registros de outro tenant (unidade, especialidade, profissional)', async () => {
    const ownProf = await ctx.http().post('/professionals').set(ta()).send({
      name: 'Dr. A',
      councilType: 'CRM',
      councilNumber: '9999',
      councilUf: 'SP',
    });
    expect(ownProf.status).toBe(201);
    const linkToB = await ctx
      .http()
      .post(`/professionals/${ownProf.body.id}/links`)
      .set(ta())
      .send({
        unitId: ids.unit,
        function: 'x1',
        startsAt: new Date().toISOString(),
      });
    expect(linkToB.status).toBe(404);
    const linkBProf = await ctx
      .http()
      .post(`/professionals/${ids.professional}/links`)
      .set(ta())
      .send({
        unitId: ids.unit,
        function: 'x1',
        startsAt: new Date().toISOString(),
      });
    expect(linkBProf.status).toBe(404);
    const specB = await ctx
      .http()
      .post('/professionals')
      .set(ta())
      .send({
        name: 'Dr. X',
        councilType: 'CRM',
        councilNumber: '8888',
        councilUf: 'SP',
        specialtyIds: [ids.specialty],
      });
    expect(specB.status).toBe(422);
    const resB = await ctx.http().post('/resources').set(ta()).send({
      unitId: ids.unit,
      code: 'INV-1',
      type: 'ROOM',
      name: 'Invasora',
      capacity: 1,
    });
    expect(resB.status).toBe(404);
    const invite = await ctx
      .http()
      .post('/users/invite')
      .set(ta())
      .send({
        email: uniqueEmail('x'),
        name: 'Xx',
        role: 'UNIT_MANAGER',
        unitId: ids.unit,
      });
    expect(invite.status).toBe(404);
    const svc = await ctx.http().post('/catalog/services').set(ta()).send({
      code: 'INV',
      kind: 'SERVICE',
      name: 'Inv',
      durationMinutes: 30,
      specialtyId: ids.specialty,
    });
    expect(svc.status).toBe(422);
  });

  it('listagens retornam apenas dados do próprio tenant', async () => {
    await createActiveUnit(ctx, a.adminToken, 'A-UNIT');
    for (const path of [
      '/units',
      '/users',
      '/professionals',
      '/resources',
      '/catalog/services',
      '/specialties',
      '/audit',
    ]) {
      const res = await ctx.http().get(path).set(ta());
      expect(res.status).toBe(200);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('B-UNIT');
      expect(text).not.toContain(b.tenantId);
      expect(text).not.toContain(ids.professional);
    }
    const audit = await ctx.http().get('/audit?limit=100').set(ta());
    expect(audit.body.data.every((e: any) => e.tenantId === a.tenantId)).toBe(
      true,
    );
  });

  it('tenant_id enviado pelo navegador (corpo, query ou cabeçalho) nunca vale como autorização', async () => {
    const body = await ctx
      .http()
      .post('/units')
      .set(ta())
      .send({ code: 'FORJ-1', name: 'Forjada', tenantId: b.tenantId });
    expect(body.status).toBe(400);
    const header = await ctx
      .http()
      .get('/units')
      .set(ta())
      .set('x-tenant-id', b.tenantId);
    expect(JSON.stringify(header.body)).not.toContain('B-UNIT');
    const query = await ctx
      .http()
      .get(`/units?tenantId=${b.tenantId}`)
      .set(ta());
    expect(query.status).toBe(400);
  });

  it('o banco recusa associação entre tenants (chaves compostas), mesmo ignorando a API', async () => {
    await expect(
      ctx.prisma.resource.create({
        data: {
          tenantId: a.tenantId,
          unitId: ids.unit,
          code: 'DB-1',
          type: 'ROOM',
          name: 'Direto',
          capacity: 1,
        },
      }),
    ).rejects.toThrow();
    await expect(
      ctx.prisma.membership.create({
        data: { tenantId: a.tenantId, userId: ids.user, role: 'RECEPTION' },
      }),
    ).rejects.toThrow();
    await expect(
      ctx.prisma.professionalLink.create({
        data: {
          tenantId: a.tenantId,
          professionalId: ids.professional,
          unitId: ids.unit,
          function: 'x',
          startsAt: new Date(),
        },
      }),
    ).rejects.toThrow();
  });

  it('sem token, ou token adulterado, nada é acessível', async () => {
    expect((await ctx.http().get('/units')).status).toBe(401);
    expect(
      (
        await ctx
          .http()
          .get('/units')
          .set(bearer(a.adminToken.slice(0, -3) + 'abc'))
      ).status,
    ).toBe(401);
  });
});
