import { randomInt } from 'node:crypto';
import {
  bearer,
  createTestContext,
  inviteAndLogin,
  onboard,
  TestContext,
  Tenant,
} from './helpers/app';

/** Gera um CPF válido e aleatório (dígitos verificadores calculados). */
function makeCpf(): string {
  const base: number[] = [];
  for (let i = 0; i < 9; i++) {
    base.push(randomInt(10));
  }
  const digit = (numbers: number[], firstWeight: number) => {
    let sum = 0;
    numbers.forEach((n, i) => (sum += n * (firstWeight - i)));
    const rest = (sum * 10) % 11;
    if (rest === 10) {
      return 0;
    }
    return rest;
  };
  const first = digit(base, 10);
  const second = digit([...base, first], 11);
  const cpf = [...base, first, second].join('');
  if (new Set(cpf).size === 1) {
    return makeCpf();
  }
  return cpf;
}

describe('Módulo 2 — Pacientes e consentimentos (API + PostgreSQL)', () => {
  let ctx: TestContext;
  let a: Tenant;
  let b: Tenant;
  let reception: string;
  let professional: string;
  const admin = () => bearer(a.adminToken);
  const adult = (extra: Record<string, unknown> = {}) => ({
    name: 'Maria da Silva',
    birthDate: '1990-05-20',
    cpf: makeCpf(),
    phone: '(11) 99999-1111',
    ...extra,
  });

  beforeAll(async () => {
    ctx = await createTestContext();
    a = await onboard(ctx, 'pac-a');
    b = await onboard(ctx, 'pac-b');
    reception = (await inviteAndLogin(ctx, a.adminToken, 'RECEPTION')).token;
    professional = (await inviteAndLogin(ctx, a.adminToken, 'PROFESSIONAL'))
      .token;
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  describe('cadastro e identificação', () => {
    it('cadastra adulto com código automático; lista mascara documentos; detalhe mostra completo', async () => {
      const body = adult();
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(body);
      expect(created.status).toBe(201);
      expect(created.body.code).toMatch(/^PAC-[0-9]{4}$/);
      expect(created.body.cpf).toBe(body.cpf);
      expect(created.body.phone).toBe('11999991111');
      expect(created.body.isMinor).toBe(false);

      const list = await ctx
        .http()
        .get('/patients')
        .query({ q: 'maria silva' })
        .set(admin());
      expect(list.status).toBe(200);
      const item = list.body.data.find((p: any) => p.id === created.body.id);
      expect(item.cpf).toMatch(/^\*\*\*\./);
      expect(JSON.stringify(list.body)).not.toContain(body.cpf);
    });

    it('busca por nome sem acento, por CPF e por código', async () => {
      const cpf = makeCpf();
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(
          adult({ name: 'José da Conceição', cpf, birthDate: '1985-01-10' }),
        );
      const byName = await ctx
        .http()
        .get('/patients')
        .query({ q: 'jose conceicao' })
        .set(admin());
      expect(byName.body.data.map((p: any) => p.id)).toContain(created.body.id);
      const byCpf = await ctx
        .http()
        .get('/patients')
        .query({ q: cpf })
        .set(admin());
      expect(byCpf.body.data.map((p: any) => p.id)).toEqual([created.body.id]);
      const byCode = await ctx
        .http()
        .get('/patients')
        .query({ q: created.body.code })
        .set(admin());
      expect(byCode.body.data.map((p: any) => p.id)).toContain(created.body.id);
    });

    it('CPF repetido devolve 409; CPF/CNS/data inválidos devolvem 422', async () => {
      const body = adult({ name: 'Carlos Pereira', birthDate: '1980-03-03' });
      expect(
        (await ctx.http().post('/patients').set(admin()).send(body)).status,
      ).toBe(201);
      const dup = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send({ ...body, name: 'Outro Nome', birthDate: '1999-09-09' });
      expect(dup.status).toBe(409);
      expect(dup.body.message).toContain('PAC-');
      const bad = (extra: Record<string, unknown>) =>
        ctx.http().post('/patients').set(admin()).send(adult(extra));
      expect((await bad({ cpf: '11111111111' })).status).toBe(422);
      expect((await bad({ cns: '123' })).status).toBe(422);
      expect((await bad({ birthDate: '2999-01-01' })).status).toBe(422);
    });

    it('menor de idade exige responsável legal e o cria junto', async () => {
      const minor = {
        name: 'Pedro Souza',
        birthDate: new Date(Date.now() - 5 * 365 * 86_400_000)
          .toISOString()
          .slice(0, 10),
      };
      const without = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(minor);
      expect(without.status).toBe(409);
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send({
          ...minor,
          guardian: {
            name: 'Ana Souza',
            relationship: 'Mãe',
            phone: '(11) 98888-7777',
          },
        });
      expect(created.status).toBe(201);
      expect(created.body.isMinor).toBe(true);
      const relatives = await ctx
        .http()
        .get(`/patients/${created.body.id}/relatives`)
        .set(admin());
      expect(relatives.body).toHaveLength(1);
      expect(relatives.body[0].kind).toBe('LEGAL_GUARDIAN');
      expect(relatives.body[0].canConsent).toBe(true);
    });

    it('duplicidade provável exige confirmação; a consulta lista os candidatos; nunca funde', async () => {
      const body = { name: 'Fernanda Lima', birthDate: '1975-07-07' };
      const first = await ctx.http().post('/patients').set(admin()).send(body);
      expect(first.status).toBe(201);
      const blocked = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(body);
      expect(blocked.status).toBe(409);
      expect(blocked.body.message).toContain(first.body.code);

      const check = await ctx
        .http()
        .get('/patients/duplicates')
        .query(body)
        .set(admin());
      expect(check.status).toBe(200);
      expect(check.body[0].code).toBe(first.body.code);
      expect(check.body[0].level).toBe('PROBABLE');

      const confirmed = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send({ ...body, confirmDuplicate: true });
      expect(confirmed.status).toBe(201);
      expect(confirmed.body.id).not.toBe(first.body.id);
    });

    it('atualização com versão antiga devolve 409; com versão atual incrementa', async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Paulo Rocha', birthDate: '1970-02-02' }));
      const id = created.body.id;
      const ok = await ctx.http().patch(`/patients/${id}`).set(admin()).send({
        rowVersion: 1,
        socialName: 'Paula',
        email: 'PAULA@exemplo.com',
      });
      expect(ok.status).toBe(200);
      expect(ok.body.rowVersion).toBe(2);
      expect(ok.body.socialName).toBe('Paula');
      expect(ok.body.email).toBe('paula@exemplo.com');
      const stale = await ctx
        .http()
        .patch(`/patients/${id}`)
        .set(admin())
        .send({ rowVersion: 1, socialName: 'Outro' });
      expect(stale.status).toBe(409);
    });

    it('Idempotency-Key repetida devolve o mesmo paciente e não guarda dados pessoais', async () => {
      const body = adult({ name: 'Rita Idem', birthDate: '1992-12-12' });
      const key = `idem-${Date.now()}`;
      const send = () =>
        ctx
          .http()
          .post('/patients')
          .set(admin())
          .set('Idempotency-Key', key)
          .send(body);
      const first = await send();
      const second = await send();
      expect(first.status).toBe(201);
      expect(second.body.id).toBe(first.body.id);
      const stored = await ctx.prisma.idempotencyKey.findFirstOrThrow({
        where: { tenantId: a.tenantId, key },
      });
      expect(JSON.stringify(stored.response)).not.toContain(body.cpf);
    });

    it('inativar exige motivo, bloqueia escritas e pode ser desfeito', async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Lucas Inativo', birthDate: '1960-06-06' }));
      const id = created.body.id;
      const noReason = await ctx
        .http()
        .post(`/patients/${id}/status`)
        .set(admin())
        .send({ to: 'INACTIVE' });
      expect(noReason.status).toBe(422);
      const inactive = await ctx
        .http()
        .post(`/patients/${id}/status`)
        .set(admin())
        .send({ to: 'INACTIVE', reason: 'Mudou de cidade' });
      expect(inactive.status).toBe(200);
      const blocked = await ctx
        .http()
        .post(`/patients/${id}/alerts`)
        .set(admin())
        .send({ type: 'ALLERGY', severity: 'HIGH', description: 'Dipirona' });
      expect(blocked.status).toBe(409);
      const back = await ctx
        .http()
        .post(`/patients/${id}/status`)
        .set(admin())
        .send({ to: 'ACTIVE' });
      expect(back.body.status).toBe('ACTIVE');
    });
  });

  describe('isolamento e permissões', () => {
    let patientId: string;
    beforeAll(async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Vera Isolada', birthDate: '1988-08-08' }));
      patientId = created.body.id;
    });

    it('outro tenant recebe 404 em todos os recursos do paciente e lista vazia', async () => {
      const tb = bearer(b.adminToken);
      const paths = [
        `/patients/${patientId}`,
        `/patients/${patientId}/relatives`,
        `/patients/${patientId}/insurances`,
        `/patients/${patientId}/alerts`,
        `/patients/${patientId}/consents`,
        `/patients/${patientId}/timeline`,
        `/patients/${patientId}/preferences`,
      ];
      for (const path of paths) {
        expect((await ctx.http().get(path).set(tb)).status).toBe(404);
      }
      const list = await ctx.http().get('/patients').set(tb);
      expect(list.body.data).toHaveLength(0);
      const patch = await ctx
        .http()
        .patch(`/patients/${patientId}`)
        .set(tb)
        .send({ rowVersion: 1, name: 'Invasor' });
      expect(patch.status).toBe(404);
    });

    it('tenantId no corpo é rejeitado (400)', async () => {
      const res = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ tenantId: b.tenantId }));
      expect(res.status).toBe(400);
    });

    it('recepção cadastra e consente, mas não registra alerta clínico nem exporta', async () => {
      const rec = bearer(reception);
      const created = await ctx
        .http()
        .post('/patients')
        .set(rec)
        .send(adult({ name: 'Paciente Recepção', birthDate: '1995-05-05' }));
      expect(created.status).toBe(201);
      const alert = await ctx
        .http()
        .post(`/patients/${created.body.id}/alerts`)
        .set(rec)
        .send({ type: 'ALLERGY', severity: 'HIGH', description: 'Dipirona' });
      expect(alert.status).toBe(403);
      const exported = await ctx
        .http()
        .post(`/patients/${created.body.id}/export`)
        .set(rec)
        .send({ purpose: 'Solicitação do titular' });
      expect(exported.status).toBe(403);
    });

    it('profissional lê e registra alerta, mas não cadastra paciente', async () => {
      const pro = bearer(professional);
      expect(
        (await ctx.http().get(`/patients/${patientId}`).set(pro)).status,
      ).toBe(200);
      const alert = await ctx
        .http()
        .post(`/patients/${patientId}/alerts`)
        .set(pro)
        .send({ type: 'ALLERGY', severity: 'HIGH', description: 'Dipirona' });
      expect(alert.status).toBe(201);
      const create = await ctx
        .http()
        .post('/patients')
        .set(pro)
        .send(adult({ name: 'Não Pode', birthDate: '1990-01-01' }));
      expect(create.status).toBe(403);
    });

    it('administrador da plataforma e suporte não acessam pacientes', async () => {
      const platform = await ctx
        .http()
        .get('/patients')
        .set(bearer(ctx.platformToken));
      expect(platform.status).toBe(403);
    });
  });

  describe('responsáveis, convênios, alertas e preferências', () => {
    let patientId: string;
    beforeAll(async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Helena Completa', birthDate: '1982-04-04' }));
      patientId = created.body.id;
    });

    it('contato de emergência exige telefone; só o responsável legal consente', async () => {
      const noPhone = await ctx
        .http()
        .post(`/patients/${patientId}/relatives`)
        .set(admin())
        .send({
          kind: 'EMERGENCY_CONTACT',
          relationship: 'Irmão',
          name: 'Davi',
        });
      expect(noPhone.status).toBe(422);
      const badConsent = await ctx
        .http()
        .post(`/patients/${patientId}/relatives`)
        .set(admin())
        .send({
          kind: 'COMPANION',
          relationship: 'Amigo',
          name: 'Caio',
          canConsent: true,
        });
      expect(badConsent.status).toBe(422);
      const ok = await ctx
        .http()
        .post(`/patients/${patientId}/relatives`)
        .set(admin())
        .send({
          kind: 'EMERGENCY_CONTACT',
          relationship: 'Irmão',
          name: 'Davi',
          phone: '(21) 97777-6666',
          canPickUpDocuments: true,
        });
      expect(ok.status).toBe(201);
      const ended = await ctx
        .http()
        .post(`/patients/${patientId}/relatives/${ok.body.id}/end`)
        .set(admin())
        .send({ reason: 'Contato desatualizado' });
      expect(ended.body.active).toBe(false);
      const again = await ctx
        .http()
        .post(`/patients/${patientId}/relatives/${ok.body.id}/end`)
        .set(admin())
        .send({ reason: 'Repetido' });
      expect(again.status).toBe(409);
    });

    it('último responsável legal de menor não pode ser encerrado', async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send({
          name: 'Bia Menor',
          birthDate: new Date(Date.now() - 3 * 365 * 86_400_000)
            .toISOString()
            .slice(0, 10),
          guardian: {
            name: 'Carla Menor',
            relationship: 'Mãe',
            phone: '(11) 95555-4444',
          },
        });
      const relatives = await ctx
        .http()
        .get(`/patients/${created.body.id}/relatives`)
        .set(admin());
      const end = await ctx
        .http()
        .post(
          `/patients/${created.body.id}/relatives/${relatives.body[0].id}/end`,
        )
        .set(admin())
        .send({ reason: 'Tentativa' });
      expect(end.status).toBe(409);
    });

    it('convênio: cadastra, sinaliza vencida e recusa carteirinha repetida', async () => {
      const body = {
        insurerName: 'Unimed',
        planName: 'Pleno',
        cardNumber: 'ab-12345',
        validUntil: '2020-01-31',
      };
      const created = await ctx
        .http()
        .post(`/patients/${patientId}/insurances`)
        .set(admin())
        .send(body);
      expect(created.status).toBe(201);
      expect(created.body.cardNumber).toBe('AB-12345');
      expect(created.body.expired).toBe(true);
      const dup = await ctx
        .http()
        .post(`/patients/${patientId}/insurances`)
        .set(admin())
        .send(body);
      expect(dup.status).toBe(409);
      const off = await ctx
        .http()
        .patch(`/patients/${patientId}/insurances/${created.body.id}`)
        .set(admin())
        .send({ active: false });
      expect(off.body.active).toBe(false);
    });

    it('alerta aparece no cabeçalho, é resolvido sem apagar e não resolve duas vezes', async () => {
      const alert = await ctx
        .http()
        .post(`/patients/${patientId}/alerts`)
        .set(admin())
        .send({ type: 'ALLERGY', severity: 'HIGH', description: 'Penicilina' });
      expect(alert.status).toBe(201);
      const detail = await ctx
        .http()
        .get(`/patients/${patientId}`)
        .set(admin());
      expect(detail.body.activeAlerts.map((x: any) => x.description)).toContain(
        'Penicilina',
      );
      const resolved = await ctx
        .http()
        .post(`/patients/${patientId}/alerts/${alert.body.id}/resolve`)
        .set(admin())
        .send({ note: 'Teste de provocação negativo' });
      expect(resolved.body.status).toBe('RESOLVED');
      const again = await ctx
        .http()
        .post(`/patients/${patientId}/alerts/${alert.body.id}/resolve`)
        .set(admin())
        .send({ note: 'Repetido' });
      expect(again.status).toBe(409);
      const all = await ctx
        .http()
        .get(`/patients/${patientId}/alerts`)
        .set(admin());
      expect(all.body.map((x: any) => x.id)).toContain(alert.body.id);
    });

    it('preferências: vazias por padrão, salvas e normalizadas', async () => {
      const empty = await ctx
        .http()
        .get(`/patients/${patientId}/preferences`)
        .set(admin());
      expect(empty.body.accessibilityNeeds).toEqual([]);
      const saved = await ctx
        .http()
        .put(`/patients/${patientId}/preferences`)
        .set(admin())
        .send({
          preferredChannel: 'WHATSAPP',
          accessibilityNeeds: ['Libras', ' Libras ', 'Cadeira de rodas'],
        });
      expect(saved.status).toBe(200);
      expect(saved.body.accessibilityNeeds).toEqual([
        'Libras',
        'Cadeira de rodas',
      ]);
    });
  });

  describe('consentimentos', () => {
    let patientId: string;
    beforeAll(async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Joana Consente', birthDate: '1991-09-09' }));
      patientId = created.body.id;
    });
    const grant = (id: string, extra: Record<string, unknown> = {}) =>
      ctx
        .http()
        .post(`/patients/${id}/consents`)
        .set(admin())
        .send({
          purpose: 'MARKETING',
          channel: 'WHATSAPP',
          termVersion: 'v1',
          ...extra,
        });
    const permission = (kind: string, channel: string) =>
      ctx
        .http()
        .get(`/patients/${patientId}/contact-permission`)
        .query({ kind, channel })
        .set(admin());

    it('marketing exige opt-in; comunicação assistencial é sempre permitida', async () => {
      expect((await permission('MARKETING', 'WHATSAPP')).body.allowed).toBe(
        false,
      );
      expect((await permission('CARE', 'WHATSAPP')).body.allowed).toBe(true);
      expect((await grant(patientId)).status).toBe(201);
      expect((await permission('MARKETING', 'WHATSAPP')).body.allowed).toBe(
        true,
      );
      expect((await permission('MARKETING', 'SMS')).body.allowed).toBe(false);
    });

    it('novo consentimento da mesma finalidade e canal substitui o anterior', async () => {
      await grant(patientId, { termVersion: 'v2' });
      const list = await ctx
        .http()
        .get(`/patients/${patientId}/consents`)
        .set(admin());
      const marketing = list.body.filter(
        (c: any) => c.purpose === 'MARKETING' && c.channel === 'WHATSAPP',
      );
      expect(marketing.filter((c: any) => c.status === 'GRANTED')).toHaveLength(
        1,
      );
      expect(marketing.some((c: any) => c.status === 'SUPERSEDED')).toBe(true);
    });

    it('validade passada, finalidade e canal inválidos são recusados', async () => {
      expect(
        (await grant(patientId, { validUntil: '2020-01-01T00:00:00Z' })).status,
      ).toBe(422);
      expect((await grant(patientId, { purpose: 'XYZ' })).status).toBe(422);
      expect((await grant(patientId, { channel: 'FAX' })).status).toBe(422);
    });

    it('bloquear marketing revoga só o marketing; assistencial continua permitido', async () => {
      await grant(patientId, { channel: 'EMAIL' });
      await grant(patientId, { purpose: 'TELEMEDICINE', channel: 'PORTAL' });
      const block = await ctx
        .http()
        .post(`/patients/${patientId}/consents/block-marketing`)
        .set(admin());
      expect(block.status).toBe(200);
      expect(block.body.revoked).toBeGreaterThanOrEqual(2);
      expect((await permission('MARKETING', 'WHATSAPP')).body.allowed).toBe(
        false,
      );
      expect((await permission('MARKETING', 'EMAIL')).body.allowed).toBe(false);
      expect((await permission('CARE', 'WHATSAPP')).body.allowed).toBe(true);
      const list = await ctx
        .http()
        .get(`/patients/${patientId}/consents`)
        .set(admin());
      const telemedicine = list.body.find(
        (c: any) => c.purpose === 'TELEMEDICINE',
      );
      expect(telemedicine.status).toBe('GRANTED');
    });

    it('revogar exige motivo e não pode ser repetido; o histórico permanece', async () => {
      const granted = await grant(patientId, {
        purpose: 'RESEARCH',
        channel: 'EMAIL',
      });
      const url = `/patients/${patientId}/consents/${granted.body.id}/revoke`;
      expect((await ctx.http().post(url).set(admin()).send({})).status).toBe(
        400,
      );
      const revoked = await ctx
        .http()
        .post(url)
        .set(admin())
        .send({ reason: 'Titular desistiu' });
      expect(revoked.body.status).toBe('REVOKED');
      expect(revoked.body.effective).toBe(false);
      expect(
        (await ctx.http().post(url).set(admin()).send({ reason: 'Repetido' }))
          .status,
      ).toBe(409);
    });

    it('paciente menor só consente por responsável legal autorizado', async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send({
          name: 'Leo Menor',
          birthDate: new Date(Date.now() - 4 * 365 * 86_400_000)
            .toISOString()
            .slice(0, 10),
          guardian: {
            name: 'Marta Menor',
            relationship: 'Mãe',
            phone: '(11) 94444-3333',
          },
        });
      const minorId = created.body.id;
      const without = await grant(minorId);
      expect(without.status).toBe(422);
      const relatives = await ctx
        .http()
        .get(`/patients/${minorId}/relatives`)
        .set(admin());
      const withGuardian = await grant(minorId, {
        grantedByRelativeId: relatives.body[0].id,
      });
      expect(withGuardian.status).toBe(201);
      expect(withGuardian.body.grantedByRelativeId).toBe(relatives.body[0].id);
    });
  });

  describe('auditoria, linha do tempo e exportação', () => {
    it('exportação exige finalidade e é auditada; linha do tempo mostra o cadastro', async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Tiago Auditado', birthDate: '1979-11-11' }));
      const id = created.body.id;
      expect(
        (await ctx.http().post(`/patients/${id}/export`).set(admin()).send({}))
          .status,
      ).toBe(400);
      const exported = await ctx
        .http()
        .post(`/patients/${id}/export`)
        .set(admin())
        .send({ purpose: 'Solicitação do titular por escrito' });
      expect(exported.status).toBe(200);
      expect(exported.body.patient.cpf).toBe(created.body.cpf);
      await ctx.http().get(`/patients/${id}`).set(admin());

      const timeline = await ctx
        .http()
        .get(`/patients/${id}/timeline`)
        .set(admin());
      const actions = timeline.body.data.map((e: any) => e.action);
      expect(actions).toContain('PATIENT_CREATED');
      expect(actions).toContain('PATIENT_EXPORTED');
      expect(actions).not.toContain('PATIENT_VIEWED');

      const events = await ctx.prisma.audit.findMany({
        where: { tenantId: a.tenantId, object: `Patient:${id}` },
      });
      expect(events.map((e) => e.action)).toContain('PATIENT_VIEWED');
      // Dado pessoal não entra na trilha append-only (não pode ser apagada depois).
      expect(JSON.stringify(events)).not.toContain(created.body.cpf);
      expect(JSON.stringify(events)).not.toContain('Tiago');
    });

    it('o banco recusa excluir paciente e consentimento', async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Nunca Apagado', birthDate: '1969-09-19' }));
      await expect(
        ctx.prisma.$executeRawUnsafe(
          `DELETE FROM patient WHERE patient_id = '${created.body.id}'`,
        ),
      ).rejects.toThrow();
      await expect(
        ctx.prisma.$executeRawUnsafe(`DELETE FROM patient_consent`),
      ).rejects.toThrow();
    });

    it('o banco recusa associar registros do paciente a outro tenant (FK composta)', async () => {
      const created = await ctx
        .http()
        .post('/patients')
        .set(admin())
        .send(adult({ name: 'Cruzado FK', birthDate: '1966-06-16' }));
      await expect(
        ctx.prisma.clinicalAlert.create({
          data: {
            tenantId: b.tenantId,
            patientId: created.body.id,
            type: 'WARNING',
            severity: 'LOW',
            description: 'Cruzado',
          },
        }),
      ).rejects.toThrow();
    });
  });
});
