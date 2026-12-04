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

  const draft = (name: string, extra: Record<string, unknown> = {}) => ({
    name: `Unidade ${name}`,
    ...extra,
  });

  it('cria em Rascunho com código automático UN-NNNN e herda o fuso da organização', async () => {
    const res = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('mat-01'));
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('RASCUNHO');
    expect(res.body.code).toMatch(/^UN-[0-9]{4}$/);
    expect(res.body.timezoneSource).toBe('ORGANIZATION_INHERITED');
    expect(res.body.effectiveTimezone).toBe('America/Sao_Paulo');
  });

  it('cada unidade recebe um código sequencial distinto; o cliente não escolhe o código', async () => {
    const a = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('SEQ-A'));
    const b = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('SEQ-B'));
    expect(a.body.code).not.toBe(b.body.code);
    const forced = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send({ ...draft('SEQ-C'), code: 'MEU-CODIGO' });
    expect(forced.status).toBe(400);
  });

  it('valida entradas: UF, fuso (lista de 12), telefone e campos desconhecidos', async () => {
    const send = (body: object) =>
      ctx.http().post('/units').set(bearer(t.adminToken)).send(body);
    expect((await send(draft('UF-1', { uf: 'XX' }))).status).toBe(422);
    expect(
      (await send(draft('TZ-1', { timezone: 'Europe/London' }))).status,
    ).toBe(422);
    expect((await send(draft('PH-1', { phone: '123' }))).status).toBe(422);
    expect((await send(draft('EXT-1', { tenantId: 'outro' }))).status).toBe(
      400,
    );
  });

  it('cria unidade sem nenhum campo opcional, normaliza telefone e aceita fuso da lista', async () => {
    const bare = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('BARE-1'));
    expect(bare.status).toBe(201);
    expect(bare.body.address).toBeNull();
    expect(bare.body.uf).toBeNull();
    const full = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(
        draft('PH-2', {
          phone: '(11) 98888-7777',
          timezone: 'America/Noronha',
        }),
      );
    expect(full.status).toBe(201);
    expect(full.body.phone).toBe('11988887777');
    expect(full.body.phoneFormatted).toBe('(11) 98888-7777');
    expect(full.body.effectiveTimezone).toBe('America/Noronha');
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

  it('unidade só com nome ativa sem pendências (campos opcionais)', async () => {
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
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ATIVA');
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

  it('código é imutável: em rascunho e depois de ativa, enviar code é recusado', async () => {
    const draftUnit = await ctx
      .http()
      .post('/units')
      .set(bearer(t.adminToken))
      .send(draft('CODE-1'));
    const bad = await ctx
      .http()
      .patch(`/units/${draftUnit.body.id}`)
      .set(bearer(t.adminToken))
      .send({ rowVersion: draftUnit.body.rowVersion, code: 'OUTRO-1' });
    expect(bad.status).toBe(400);
    const id = await createActiveUnit(ctx, t.adminToken, 'CODE-3');
    const unit = (
      await ctx.http().get(`/units/${id}`).set(bearer(t.adminToken))
    ).body;
    const renamed = await ctx
      .http()
      .patch(`/units/${id}`)
      .set(bearer(t.adminToken))
      .send({ rowVersion: unit.rowVersion, name: 'Renomeada' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.code).toBe(unit.code);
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
    expect(res.body.data.every((u: any) => u.name.includes('FLOW'))).toBe(true);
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
        where: { tenantId: t.tenantId, name: 'Unidade IDEM-1' },
      }),
    ).toBe(1);
    expect(
      await ctx.prisma.domainEvent.count({
        where: {
          tenantId: t.tenantId,
          type: 'unit.created',
          payload: { path: ['code'], equals: a.body.code },
        },
      }),
    ).toBe(1);
  });
});
