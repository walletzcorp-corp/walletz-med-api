import { LinkLifecycleService } from '../src/application/professional/link-lifecycle.service';
import {
  bearer,
  createActiveUnit,
  createTestContext,
  inviteAndLogin,
  onboard,
  TestContext,
  Tenant,
} from './helpers/app';

describe('Profissionais, recursos e catálogo (API + PostgreSQL)', () => {
  let ctx: TestContext;
  let t: Tenant;
  let unitId: string;
  const admin = () => bearer(t.adminToken);

  beforeAll(async () => {
    ctx = await createTestContext();
    t = await onboard(ctx, 'cad');
    unitId = await createActiveUnit(ctx, t.adminToken, 'CAD-1');
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  describe('profissionais e vínculos', () => {
    let specialtyId: string;
    let professional: any;

    it('cria especialidade (código único) e profissional com credencial e especialidade', async () => {
      const spec = await ctx
        .http()
        .post('/specialties')
        .set(admin())
        .send({ code: 'DERMA', name: 'Dermatologia' });
      expect(spec.status).toBe(201);
      specialtyId = spec.body.id;
      expect(
        (
          await ctx
            .http()
            .post('/specialties')
            .set(admin())
            .send({ code: 'derma', name: 'Outra' })
        ).status,
      ).toBe(409);
      const res = await ctx
        .http()
        .post('/professionals')
        .set(admin())
        .send({
          name: 'Dra. Teste',
          councilType: 'CRM',
          councilNumber: '55555',
          councilUf: 'sp',
          specialtyIds: [specialtyId],
        });
      expect(res.status).toBe(201);
      expect(res.body.councilUf).toBe('SP');
      expect(res.body.specialties[0].code).toBe('DERMA');
      professional = res.body;
    });

    it('registro de conselho duplicado devolve 409; credencial inválida devolve 400/422', async () => {
      const dup = await ctx.http().post('/professionals').set(admin()).send({
        name: 'Outra Pessoa',
        councilType: 'CRM',
        councilNumber: '55555',
        councilUf: 'SP',
      });
      expect(dup.status).toBe(409);
      expect(
        (
          await ctx.http().post('/professionals').set(admin()).send({
            name: 'Xx',
            councilType: 'INVALIDO',
            councilNumber: '1',
            councilUf: 'SP',
          })
        ).status,
      ).toBe(400);
      expect(
        (
          await ctx.http().post('/professionals').set(admin()).send({
            name: 'Xx',
            councilType: 'CRM',
            councilNumber: '2',
            councilUf: 'ZZ',
          })
        ).status,
      ).toBe(422);
    });

    it('vínculo: Pendente → Vigente; elegibilidade respeita vigência; encerrar exige motivo', async () => {
      const start = new Date(Date.now() - 3_600_000).toISOString();
      const link = await ctx
        .http()
        .post(`/professionals/${professional.id}/links`)
        .set(admin())
        .send({ unitId, function: 'Dermatologista', startsAt: start });
      expect(link.status).toBe(201);
      expect(link.body.status).toBe('PENDING');
      const before = await ctx
        .http()
        .get(`/professionals/${professional.id}/eligibility?unitId=${unitId}`)
        .set(admin());
      expect(before.body.eligible).toBe(false);
      const active = await ctx
        .http()
        .post(`/links/${link.body.id}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(active.body.status).toBe('ACTIVE');
      const after = await ctx
        .http()
        .get(`/professionals/${professional.id}/eligibility?unitId=${unitId}`)
        .set(admin());
      expect(after.body.eligible).toBe(true);
      const past = await ctx
        .http()
        .get(
          `/professionals/${professional.id}/eligibility?unitId=${unitId}&at=${encodeURIComponent(new Date(Date.now() - 86_400_000).toISOString())}`,
        )
        .set(admin());
      expect(past.body.eligible).toBe(false);
      expect(
        (
          await ctx
            .http()
            .post(`/links/${link.body.id}/status`)
            .set(admin())
            .send({ to: 'ENDED' })
        ).status,
      ).toBe(422);
      const ended = await ctx
        .http()
        .post(`/links/${link.body.id}/status`)
        .set(admin())
        .send({ to: 'ENDED', reason: 'Desligamento' });
      expect(ended.body.status).toBe('ENDED');
      expect(
        (
          await ctx
            .http()
            .post(`/links/${link.body.id}/status`)
            .set(admin())
            .send({ to: 'ACTIVE' })
        ).status,
      ).toBe(422);
    });

    it('datas inválidas e unidade inativa não aceitam vínculo', async () => {
      const now = Date.now();
      const bad = await ctx
        .http()
        .post(`/professionals/${professional.id}/links`)
        .set(admin())
        .send({
          unitId,
          function: 'Fn',
          startsAt: new Date(now).toISOString(),
          endsAt: new Date(now - 1000).toISOString(),
        });
      expect(bad.status).toBe(422);
      const blockedUnit = await createActiveUnit(ctx, t.adminToken, 'CAD-BLK');
      await ctx
        .http()
        .post(`/units/${blockedUnit}/status`)
        .set(admin())
        .send({ to: 'BLOQUEADA', reason: 'teste' });
      const res = await ctx
        .http()
        .post(`/professionals/${professional.id}/links`)
        .set(admin())
        .send({
          unitId: blockedUnit,
          function: 'Fn',
          startsAt: new Date(now).toISOString(),
        });
      expect(res.status).toBe(409);
    });

    it('vínculo vencido: aparece como Expirado, alerta de vencimento e rotina de vigência (BR-ORG-009)', async () => {
      const prof = await ctx.http().post('/professionals').set(admin()).send({
        name: 'Dr. Vigência',
        councilType: 'CRO',
        councilNumber: '777',
        councilUf: 'RJ',
      });
      const soon = new Date(Date.now() + 10 * 86_400_000).toISOString();
      const link = await ctx
        .http()
        .post(`/professionals/${prof.body.id}/links`)
        .set(admin())
        .send({
          unitId,
          function: 'Dentista',
          startsAt: new Date(Date.now() - 86_400_000).toISOString(),
          endsAt: soon,
        });
      await ctx
        .http()
        .post(`/links/${link.body.id}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      const expiring = await ctx
        .http()
        .get('/links/expiring?days=30')
        .set(admin());
      expect(expiring.body.map((l: any) => l.id)).toContain(link.body.id);

      const lifecycle = ctx.app.get(LinkLifecycleService);
      const alerted = await lifecycle.run(new Date());
      expect(alerted.alerts).toBeGreaterThanOrEqual(1);
      expect((await lifecycle.run(new Date())).alerts).toBe(0);
      expect(
        await ctx.prisma.domainEvent.count({
          where: { tenantId: t.tenantId, type: 'professional_link.expiring' },
        }),
      ).toBeGreaterThanOrEqual(1);

      await ctx.prisma.professionalLink.update({
        where: { id: link.body.id },
        data: { endsAt: new Date(Date.now() - 1000) },
      });
      const listed = await ctx
        .http()
        .get(`/professionals/${prof.body.id}/links`)
        .set(admin());
      expect(listed.body[0].effectiveStatus).toBe('EXPIRED');
      const el = await ctx
        .http()
        .get(`/professionals/${prof.body.id}/eligibility?unitId=${unitId}`)
        .set(admin());
      expect(el.body.eligible).toBe(false);
      const ran = await lifecycle.run(new Date());
      expect(ran.expired).toBeGreaterThanOrEqual(1);
      const persisted = await ctx.prisma.professionalLink.findUniqueOrThrow({
        where: { id: link.body.id },
      });
      expect(persisted.status).toBe('EXPIRED');
      const audit = await ctx.prisma.audit.findFirstOrThrow({
        where: { action: 'LINK_EXPIRED', tenantId: t.tenantId },
      });
      expect(audit.actorType).toBe('SYSTEM');
      expect(audit.actor).toBeNull();
    });

    it('gestor de unidade só gerencia vínculos da sua unidade; recepção não gerencia', async () => {
      const other = await createActiveUnit(ctx, t.adminToken, 'CAD-2');
      const manager = await inviteAndLogin(
        ctx,
        t.adminToken,
        'UNIT_MANAGER',
        unitId,
      );
      const own = await ctx
        .http()
        .post(`/professionals/${professional.id}/links`)
        .set(bearer(manager.token))
        .send({ unitId, function: 'Fn2', startsAt: new Date().toISOString() });
      expect(own.status).toBe(201);
      const foreign = await ctx
        .http()
        .post(`/professionals/${professional.id}/links`)
        .set(bearer(manager.token))
        .send({
          unitId: other,
          function: 'Fn2',
          startsAt: new Date().toISOString(),
        });
      expect(foreign.status).toBe(404);
      const rec = await inviteAndLogin(ctx, t.adminToken, 'RECEPTION');
      expect(
        (
          await ctx
            .http()
            .post(`/professionals/${professional.id}/links`)
            .set(bearer(rec.token))
            .send({
              unitId,
              function: 'Fn2',
              startsAt: new Date().toISOString(),
            })
        ).status,
      ).toBe(403);
    });

    it('atualização com versão antiga devolve 409; inativar o profissional bloqueia novos vínculos', async () => {
      const stale = await ctx
        .http()
        .patch(`/professionals/${professional.id}`)
        .set(admin())
        .send({ rowVersion: 99, name: 'Novo Nome' });
      expect(stale.status).toBe(409);
      const current = (
        await ctx.http().get(`/professionals/${professional.id}`).set(admin())
      ).body;
      const off = await ctx
        .http()
        .patch(`/professionals/${professional.id}`)
        .set(admin())
        .send({ rowVersion: current.rowVersion, status: 'INACTIVE' });
      expect(off.body.status).toBe('INACTIVE');
      const link = await ctx
        .http()
        .post(`/professionals/${professional.id}/links`)
        .set(admin())
        .send({ unitId, function: 'Fn3', startsAt: new Date().toISOString() });
      expect(link.status).toBe(409);
    });
  });

  describe('recursos físicos', () => {
    it('cria recurso (código único por unidade), ativa, bloqueia com motivo e indica se é agendável', async () => {
      const res = await ctx.http().post('/resources').set(admin()).send({
        unitId,
        code: 'sala-01',
        type: 'ROOM',
        name: 'Sala 01',
        capacity: 2,
        location: '1º andar',
        constraints: 'Somente adultos',
      });
      expect(res.status).toBe(201);
      expect(res.body.code).toBe('SALA-01');
      expect(res.body.status).toBe('DRAFT');
      expect(res.body.schedulable).toBe(false);
      expect(
        (
          await ctx.http().post('/resources').set(admin()).send({
            unitId,
            code: 'SALA-01',
            type: 'CHAIR',
            name: 'Dup',
            capacity: 1,
          })
        ).status,
      ).toBe(409);
      const active = await ctx
        .http()
        .post(`/resources/${res.body.id}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(active.body.schedulable).toBe(true);
      expect(
        (
          await ctx
            .http()
            .post(`/resources/${res.body.id}/status`)
            .set(admin())
            .send({ to: 'BLOCKED' })
        ).status,
      ).toBe(422);
      const blocked = await ctx
        .http()
        .post(`/resources/${res.body.id}/status`)
        .set(admin())
        .send({ to: 'BLOCKED', reason: 'Manutenção' });
      expect(blocked.body.schedulable).toBe(false);
      const released = await ctx
        .http()
        .post(`/resources/${res.body.id}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(released.body.schedulable).toBe(true);
      const code = await ctx
        .http()
        .patch(`/resources/${res.body.id}`)
        .set(admin())
        .send({ rowVersion: released.body.rowVersion, code: 'OUTRO-9' });
      expect(code.status).toBe(409);
      const history = await ctx
        .http()
        .get(`/resources/${res.body.id}/history`)
        .set(admin());
      expect(history.body.length).toBeGreaterThanOrEqual(4);
      expect(
        await ctx.prisma.domainEvent.count({
          where: { tenantId: t.tenantId, type: 'resource.status_changed' },
        }),
      ).toBeGreaterThanOrEqual(3);
    });

    it('recurso deixa de ser agendável quando a unidade é bloqueada; vigência vencida também', async () => {
      const u = await createActiveUnit(ctx, t.adminToken, 'CAD-RES');
      const res = await ctx.http().post('/resources').set(admin()).send({
        unitId: u,
        code: 'POL-1',
        type: 'CHAIR',
        name: 'Poltrona 1',
        capacity: 1,
      });
      await ctx
        .http()
        .post(`/resources/${res.body.id}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      await ctx
        .http()
        .post(`/units/${u}/status`)
        .set(admin())
        .send({ to: 'BLOQUEADA', reason: 'teste' });
      expect(
        (await ctx.http().get(`/resources/${res.body.id}`).set(admin())).body
          .schedulable,
      ).toBe(false);
      const eq = await ctx.http().post('/resources').set(admin()).send({
        unitId,
        code: 'EQ-1',
        type: 'EQUIPMENT',
        name: 'Equip',
        capacity: 1,
        validFrom: '2020-01-01T00:00:00Z',
        validTo: '2021-01-01T00:00:00Z',
      });
      await ctx
        .http()
        .post(`/resources/${eq.body.id}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(
        (await ctx.http().get(`/resources/${eq.body.id}`).set(admin())).body
          .schedulable,
      ).toBe(false);
      expect(
        (
          await ctx.http().post('/resources').set(admin()).send({
            unitId: u,
            code: 'X-1',
            type: 'ROOM',
            name: 'Nova',
            capacity: 1,
          })
        ).status,
      ).toBe(409);
    });

    it('validações: tipo, capacidade e vigência inválidos', async () => {
      const send = (body: object) =>
        ctx
          .http()
          .post('/resources')
          .set(admin())
          .send({
            unitId,
            code: 'V-1',
            type: 'ROOM',
            name: 'Val',
            capacity: 1,
            ...body,
          });
      expect((await send({ type: 'AVIAO' })).status).toBe(400);
      expect((await send({ capacity: 0 })).status).toBe(400);
      expect(
        (
          await send({
            validFrom: '2026-06-01T00:00:00Z',
            validTo: '2026-05-01T00:00:00Z',
          })
        ).status,
      ).toBe(422);
    });

    it('listagem filtra por unidade, tipo e status com paginação', async () => {
      const res = await ctx
        .http()
        .get(`/resources?unitId=${unitId}&type=ROOM&limit=5`)
        .set(admin());
      expect(res.status).toBe(200);
      expect(
        res.body.data.every(
          (r: any) => r.unitId === unitId && r.type === 'ROOM',
        ),
      ).toBe(true);
    });
  });

  describe('catálogo: serviços, procedimentos e preços versionados', () => {
    let v1: any;

    it('cria rascunho, exige preço para aprovar e bloqueia sobreposição de vigência', async () => {
      const created = await ctx
        .http()
        .post('/catalog/services')
        .set(admin())
        .send({
          code: 'cons-01',
          kind: 'SERVICE',
          name: 'Consulta',
          durationMinutes: 30,
        });
      expect(created.status).toBe(201);
      expect(created.body.code).toBe('CONS-01');
      expect(created.body.version).toBe(1);
      v1 = created.body;
      expect(
        (
          await ctx
            .http()
            .post(`/catalog/services/${v1.id}/approve`)
            .set(admin())
        ).status,
      ).toBe(422);
      const price = await ctx
        .http()
        .post(`/catalog/services/${v1.id}/prices`)
        .set(admin())
        .send({
          payerType: 'particular',
          amountCents: 25000,
          validFrom: '2026-01-01T00:00:00Z',
        });
      expect(price.status).toBe(201);
      expect(price.body.prices[0]).toMatchObject({
        payerType: 'PARTICULAR',
        amountCents: 25000,
        currency: 'BRL',
      });
      const overlap = await ctx
        .http()
        .post(`/catalog/services/${v1.id}/prices`)
        .set(admin())
        .send({
          payerType: 'PARTICULAR',
          amountCents: 30000,
          validFrom: '2026-06-01T00:00:00Z',
        });
      expect(overlap.status).toBe(409);
      expect(
        (
          await ctx
            .http()
            .post(`/catalog/services/${v1.id}/prices`)
            .set(admin())
            .send({
              payerType: 'CONVENIO',
              amountCents: 18000,
              validFrom: '2026-06-01T00:00:00Z',
            })
        ).status,
      ).toBe(201);
      expect(
        (
          await ctx.http().post('/catalog/services').set(admin()).send({
            code: 'CONS-01',
            kind: 'SERVICE',
            name: 'Dup',
            durationMinutes: 30,
          })
        ).status,
      ).toBe(409);
      expect(
        (
          await ctx.http().post('/catalog/services').set(admin()).send({
            code: 'BAD',
            kind: 'SERVICE',
            name: 'Curta',
            durationMinutes: 1,
          })
        ).status,
      ).toBe(400);
    });

    it('publicar exige aprovação; versão publicada é imutável; nova versão substitui a anterior sem reescrever histórico', async () => {
      expect(
        (
          await ctx
            .http()
            .post(`/catalog/services/${v1.id}/publish`)
            .set(admin())
            .send({})
        ).status,
      ).toBe(422);
      expect(
        (
          await ctx
            .http()
            .post(`/catalog/services/${v1.id}/approve`)
            .set(admin())
        ).body.status,
      ).toBe('APPROVED');
      expect(
        (
          await ctx
            .http()
            .patch(`/catalog/services/${v1.id}`)
            .set(admin())
            .send({ name: 'Alterada' })
        ).status,
      ).toBe(409);
      const published = await ctx
        .http()
        .post(`/catalog/services/${v1.id}/publish`)
        .set(admin())
        .send({});
      expect(published.body.status).toBe('PUBLISHED');
      expect(
        (
          await ctx
            .http()
            .patch(`/catalog/services/${v1.id}`)
            .set(admin())
            .send({ name: 'Alterada' })
        ).status,
      ).toBe(409);
      expect(
        (
          await ctx
            .http()
            .post(`/catalog/services/${v1.id}/prices`)
            .set(admin())
            .send({
              payerType: 'X1',
              amountCents: 1,
              validFrom: '2027-01-01T00:00:00Z',
            })
        ).status,
      ).toBe(409);

      const v2 = await ctx
        .http()
        .post(`/catalog/services/${v1.id}/new-version`)
        .set(admin());
      expect(v2.status).toBe(201);
      expect(v2.body.version).toBe(2);
      expect(v2.body.status).toBe('DRAFT');
      expect(v2.body.prices).toHaveLength(2);
      expect(
        (
          await ctx
            .http()
            .post(`/catalog/services/${v1.id}/new-version`)
            .set(admin())
        ).status,
      ).toBe(409);
      await ctx
        .http()
        .post(`/catalog/services/${v2.body.id}/approve`)
        .set(admin());
      const pub2 = await ctx
        .http()
        .post(`/catalog/services/${v2.body.id}/publish`)
        .set(admin())
        .send({});
      expect(pub2.body.status).toBe('PUBLISHED');
      const old = await ctx
        .http()
        .get(`/catalog/services/${v1.id}`)
        .set(admin());
      expect(old.body.status).toBe('SUPERSEDED');
      expect(old.body.validTo).not.toBeNull();
      expect(old.body.name).toBe('Consulta');
      const history = await ctx
        .http()
        .get(`/catalog/services/${v1.id}/history`)
        .set(admin());
      expect(history.body.map((h: any) => h.toStatus)).toEqual(
        expect.arrayContaining([
          'DRAFT',
          'APPROVED',
          'PUBLISHED',
          'SUPERSEDED',
        ]),
      );
      expect(
        await ctx.prisma.domainEvent.count({
          where: { tenantId: t.tenantId, type: 'catalog.published' },
        }),
      ).toBe(2);
    });

    it('somente quem tem catalog:publish aprova e publica; leitura por perfis de consulta', async () => {
      const draft = await ctx
        .http()
        .post('/catalog/services')
        .set(admin())
        .send({
          code: 'PROC-01',
          kind: 'PROCEDURE',
          name: 'Procedimento',
          durationMinutes: 60,
        });
      await ctx
        .http()
        .post(`/catalog/services/${draft.body.id}/prices`)
        .set(admin())
        .send({
          payerType: 'PARTICULAR',
          amountCents: 5000,
          validFrom: '2026-01-01T00:00:00Z',
        });
      const tech = await inviteAndLogin(ctx, t.adminToken, 'TECH_RESPONSIBLE');
      expect(
        (
          await ctx
            .http()
            .post(`/catalog/services/${draft.body.id}/approve`)
            .set(bearer(tech.token))
        ).status,
      ).toBe(403);
      expect(
        (await ctx.http().get('/catalog/services').set(bearer(tech.token)))
          .status,
      ).toBe(200);
      expect(
        (
          await ctx
            .http()
            .post('/catalog/services')
            .set(bearer(tech.token))
            .send({
              code: 'X-9',
              kind: 'SERVICE',
              name: 'Xx',
              durationMinutes: 10,
            })
        ).status,
      ).toBe(403);
    });

    it('lista com busca, filtro e paginação', async () => {
      const res = await ctx
        .http()
        .get('/catalog/services?q=cons&kind=SERVICE&limit=5')
        .set(admin());
      expect(res.body.data.length).toBeGreaterThanOrEqual(2);
      expect(res.body.data.every((s: any) => s.kind === 'SERVICE')).toBe(true);
    });
  });
});
