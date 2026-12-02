import {
  bearer,
  createActiveUnit,
  createTestContext,
  inviteAndLogin,
  onboard,
  TestContext,
  Tenant,
} from './helpers/app';

describe('Unidades (API + PostgreSQL)', () => {
  let ctx: TestContext;
  let t: Tenant;

  beforeAll(async () => {
    ctx = await createTestContext();
    t = await onboard(ctx, 'unid');
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const draft = (code: string, extra: Record<string, unknown> = {}) => ({
    code,
    name: `Unidade ${code}`,
    ...extra,
  });

  it('cria em Rascunho, herda fuso da organização e normaliza o código', async () => {
    const res = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('mat-01'));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('RASCUNHO');
    expect(res.body.code).toBe('MAT-01');
    expect(res.body.timezoneSource).toBe('ORGANIZATION_INHERITED');
    expect(res.body.effectiveTimezone).toBe('America/Sao_Paulo');
  });

  it('código duplicado na organização devolve 409', async () => {
    await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('DUP-1'));
    const dup = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('dup-1'));
    expect(dup.status).toBe(409);
  });

  it('valida entradas: UF, fuso, código e campos desconhecidos', async () => {
    const send = (body: object) =>
      ctx.http().post('/units').set(bearer(t.adminToken)).send(body);
    expect((await send(draft('UF-1', { uf: 'XX' }))).status).toBe(422);
    expect(
      (await send(draft('TZ-1', { timezone: 'Marte/Olimpo' }))).status,
    ).toBe(422);
    expect((await send(draft('com espaço'))).status).toBe(422);
    expect((await send(draft('EXT-1', { tenantId: 'outro' }))).status).toBe(
      400,
    );
  });

  it('override de fuso é indicado como origem própria', async () => {
    const res = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('TZ-2', { timezone: 'America/Manaus' }));
    expect(res.body.timezoneSource).toBe('UNIT_OVERRIDE');
    expect(res.body.effectiveTimezone).toBe('America/Manaus');
  });

  it('ativação lista TODAS as pendências e não ativa parcialmente', async () => {
    const created = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('PEND-1'));
    const res = await ctx
      .http()
      .post(`/units/${created.body.id}/status`)
      .set(bearer(t.adminToken))
      .send({ to: 'ATIVA' });
    expect(res.status).toBe(422);
    expect(res.body.pending).toEqual([
      'endereço',
      'município',
      'UF',
      'responsável',
    ]);
    const after = await ctx
      .http()
      .get(`/units/${created.body.id}`)
      .set(bearer(t.adminToken));
    expect(after.body.status).toBe('RASCUNHO');
  });

  it('completa, ativa, bloqueia com motivo, reativa e inativa; transições inválidas são recusadas', async () => {
    const id = await createActiveUnit(ctx, t.adminToken, 'FLOW-1');
    const noReason = await ctx
      .http()
      .post(`/units/${id}/status`)
      .set(bearer(t.adminToken))
      .send({ to: 'BLOQUEADA' });
    expect(noReason.status).toBe(422);
    const blocked = await ctx
      .http()
      .post(`/units/${id}/status`)
      .set(bearer(t.adminToken))
      .send({ to: 'BLOQUEADA', reason: 'Reforma' });
    expect(blocked.body.status).toBe('BLOQUEADA');
    const edit = await ctx
      .http()
      .patch(`/units/${id}`)
      .set(bearer(t.adminToken))
      .send({ rowVersion: blocked.body.rowVersion, name: 'Novo' });
    expect(edit.status).toBe(409);
    const reactivated = await ctx
      .http()
      .post(`/units/${id}/status`)
      .set(bearer(t.adminToken))
      .send({ to: 'ATIVA' });
    expect(reactivated.body.status).toBe('ATIVA');
    const inactive = await ctx
      .http()
      .post(`/units/${id}/status`)
      .set(bearer(t.adminToken))
      .send({ to: 'INATIVA', reason: 'Encerrada' });
    expect(inactive.body.status).toBe('INATIVA');
    const back = await ctx
      .http()
      .post(`/units/${id}/status`)
      .set(bearer(t.adminToken))
      .send({ to: 'ATIVA' });
    expect(back.status).toBe(422);
    const history = await ctx
      .http()
      .get(`/units/${id}/history`)
      .set(bearer(t.adminToken));
    expect(history.body.map((h: any) => h.toStatus)).toEqual(
      expect.arrayContaining(['RASCUNHO', 'ATIVA', 'BLOQUEADA', 'INATIVA']),
    );
  });

  it('código é imutável após a ativação, mas pode mudar em rascunho', async () => {
    const draftUnit = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('CODE-1'));
    const ok = await ctx
      .http()
      .patch(`/units/${draftUnit.body.id}`)
      .set(bearer(t.adminToken))
      .send({ rowVersion: draftUnit.body.rowVersion, code: 'code-2' });
    expect(ok.status).toBe(200);
    expect(ok.body.code).toBe('CODE-2');
    const id = await createActiveUnit(ctx, t.adminToken, 'CODE-3');
    const unit = (
      await ctx.http().get(`/units/${id}`).set(bearer(t.adminToken))
    ).body;
    const bad = await ctx
      .http()
      .patch(`/units/${id}`)
      .set(bearer(t.adminToken))
      .send({ rowVersion: unit.rowVersion, code: 'CODE-9' });
    expect(bad.status).toBe(409);
  });

  it('atualização concorrente com versão antiga devolve 409 e não sobrescreve', async () => {
    const created = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('CONC-1'));
    const first = await ctx
      .http()
      .patch(`/units/${created.body.id}`)
      .set(bearer(t.adminToken))
      .send({ rowVersion: 1, name: 'Primeiro' });
    expect(first.status).toBe(200);
    const stale = await ctx
      .http()
      .patch(`/units/${created.body.id}`)
      .set(bearer(t.adminToken))
      .send({ rowVersion: 1, name: 'Segundo' });
    expect(stale.status).toBe(409);
    const read = await ctx
      .http()
      .get(`/units/${created.body.id}`)
      .set(bearer(t.adminToken));
    expect(read.body.name).toBe('Primeiro');
  });

  it('listagem tem busca, filtro por status e paginação', async () => {
    const res = await ctx
      .http()
      .get('/units?q=FLOW&limit=5')
      .set(bearer(t.adminToken));
    expect(res.status).toBe(200);
    expect(res.body.data.every((u: any) => u.code.includes('FLOW'))).toBe(true);
    const page = await ctx
      .http()
      .get('/units?page=1&limit=2')
      .set(bearer(t.adminToken));
    expect(page.body.data.length).toBeLessThanOrEqual(2);
    expect(page.body.meta.total).toBeGreaterThan(2);
    const byStatus = await ctx
      .http()
      .get('/units?status=RASCUNHO')
      .set(bearer(t.adminToken));
    expect(byStatus.body.data.every((u: any) => u.status === 'RASCUNHO')).toBe(
      true,
    );
    const bad = await ctx
      .http()
      .get('/units?limit=1000')
      .set(bearer(t.adminToken));
    expect(bad.status).toBe(400);
  });

  it('gestor de unidade só enxerga e altera a própria unidade; recepção não escreve', async () => {
    const unitA = await createActiveUnit(ctx, t.adminToken, 'ESC-A');
    const unitB = await createActiveUnit(ctx, t.adminToken, 'ESC-B');
    const manager = await inviteAndLogin(
      ctx,
      t.adminToken,
      'UNIT_MANAGER',
      unitA,
    );
    const list = await ctx.http().get('/units').set(bearer(manager.token));
    expect(list.body.data.map((u: any) => u.id)).toEqual([unitA]);
    expect(
      (await ctx.http().get(`/units/${unitB}`).set(bearer(manager.token)))
        .status,
    ).toBe(404);
    const unit = (
      await ctx.http().get(`/units/${unitA}`).set(bearer(manager.token))
    ).body;
    expect(
      (
        await ctx
          .http()
          .patch(`/units/${unitA}`)
          .set(bearer(manager.token))
          .send({ rowVersion: unit.rowVersion, name: 'Renomeada' })
      ).status,
    ).toBe(200);
    expect(
      (
        await ctx
          .http()
          .patch(`/units/${unitB}`)
          .set(bearer(manager.token))
          .send({ rowVersion: 1, name: 'X1' })
      ).status,
    ).toBe(404);
    expect(
      (
        await ctx
          .http()
          .post('/units')
          .set(bearer(manager.token))
          .send(draft('NOVA-1'))
      ).status,
    ).toBe(403);
    expect(
      (
        await ctx
          .http()
          .post(`/units/${unitA}/status`)
          .set(bearer(manager.token))
          .send({ to: 'BLOQUEADA', reason: 'x' })
      ).status,
    ).toBe(403);

    const reception = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
    expect(
      (await ctx.http().get('/units').set(bearer(reception.token))).status,
    ).toBe(200);
    expect(
      (
        await ctx
          .http()
          .post('/units')
          .set(bearer(reception.token))
          .send(draft('REC-1'))
      ).status,
    ).toBe(403);
  });

  it('duas unidades mantêm configurações próprias sem cruzar dados', async () => {
    const a = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('CFG-A', { timezone: 'America/Manaus', address: 'Rua A' }));
    const b = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('CFG-B', { address: 'Rua B' }));
    expect(a.body.effectiveTimezone).toBe('America/Manaus');
    expect(b.body.effectiveTimezone).toBe('America/Sao_Paulo');
    expect(a.body.address).not.toBe(b.body.address);
  });

  it('Idempotency-Key repetida não duplica unidade nem evento', async () => {
    const key = `unit-${Date.now()}`;
    const send = () =>
      ctx
        .http()
        .post('/units')
        .set(bearer(t.adminToken))
        .set('Idempotency-Key', key)
        .send(draft('IDEM-1'));
    const a = await send();
    const b = await send();
    expect(b.body.id).toBe(a.body.id);
    expect(
      await ctx.prisma.unit.count({
        where: { tenantId: t.tenantId, unitCode: 'IDEM-1' },
      }),
    ).toBe(1);
    expect(
      await ctx.prisma.domainEvent.count({
        where: {
          tenantId: t.tenantId,
          type: 'unit.created',
          payload: { path: ['code'], equals: 'IDEM-1' },
        },
      }),
    ).toBe(1);
  });
});
