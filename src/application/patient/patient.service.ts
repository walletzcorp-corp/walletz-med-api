import { Injectable } from '@nestjs/common';
import { Patient, PatientStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { uniqueViolationTarget } from '../../prisma/prisma-errors';
import { currentTenantId } from '../../common/context/request-context';
import {
  ConflictError,
  ValidationError,
} from '../../common/errors/common.errors';
import {
  assertTransition,
  PATIENT_TRANSITIONS,
} from '../../common/state/state-machine';
import { Cns } from '../../entities/cns';
import { Cpf } from '../../entities/cpf';
import { OrganizationRules } from '../../entities/organization.entity';
import {
  DuplicateDetector,
  DuplicateMatch,
  IdentityData,
} from '../../entities/patient-duplicates';
import { PatientRules } from '../../entities/patient.entity';
import { RelativeRules } from '../../entities/patient-relative';
import { Phone } from '../../entities/phone';
import { AuditService } from '../shared/audit.service';
import { CodeSequenceService } from '../shared/code-sequence.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { IdempotencyService } from '../shared/idempotency.service';
import { OrgContextService } from '../shared/org-context.service';
import { StatusHistoryService } from '../shared/status-history.service';
import { ChangeStatusDto } from '../../apresentation/dto/organization.dto';
import { buildMeta } from '../../apresentation/dto/pagination.dto';
import {
  CreatePatientDto,
  DuplicateCheckQueryDto,
  ExportPatientDto,
  GuardianDto,
  ListPatientsQueryDto,
  TimelineQueryDto,
  UpdatePatientDto,
} from '../../apresentation/dto/patient.dto';
import { PatientContextService } from './patient-context.service';

/** Campos do paciente já validados e normalizados. */
interface PatientFields {
  name: string;
  searchName: string;
  socialName: string | null;
  birthDate: Date;
  sex: string | null;
  cpf: string | null;
  cns: string | null;
  email: string | null;
  phone: string | null;
  zipCode: string | null;
  street: string | null;
  streetNumber: string | null;
  complement: string | null;
  district: string | null;
  city: string | null;
  state: string | null;
}

/** Campos que identificam a pessoa: se mudarem, a checagem de duplicidade roda de novo. */
const IDENTITY_FIELDS: Array<keyof PatientFields> = [
  'cpf',
  'cns',
  'searchName',
  'birthDate',
  'phone',
];

/** Cadastro parecido com a identidade consultada (sem dados além do necessário para decidir). */
export interface DuplicateCandidate extends DuplicateMatch {
  id: string;
  code: string;
  name: string;
  birthDate: string;
  cpf: string | null;
}

const LEVEL_ORDER = { CERTAIN: 0, PROBABLE: 1, POSSIBLE: 2 };

/** Cadastro e identificação do paciente (RF-PAC-001, 004, 009, 010; RN-009, RN-015). */
@Injectable()
export class PatientService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
    private readonly context: PatientContextService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly events: DomainEventsService,
    private readonly codes: CodeSequenceService,
    private readonly idempotency: IdempotencyService,
  ) {}

  /** Lista pacientes do tenant com busca (nome sem acento, CPF, CNS, telefone ou código). CPF e CNS saem mascarados. */
  async list(query: ListPatientsQueryDto) {
    const where: Prisma.PatientWhereInput = { tenantId: currentTenantId() };
    if (query.status) {
      where.status = query.status as PatientStatus;
    }
    if (query.q) {
      where.OR = this.searchConditions(query.q);
    }
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.patient.findMany({
        where,
        orderBy: [{ searchName: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.patient.count({ where }),
    ]);
    return {
      data: rows.map((row) => this.toSummary(row)),
      meta: buildMeta(query.page, query.limit, total),
    };
  }

  /** Detalhe completo. A leitura do cadastro é auditada (acesso a dado pessoal de saúde). */
  async get(id: string) {
    const patient = await this.context.find(id);
    await this.audit.record({
      action: 'PATIENT_VIEWED',
      object: `Patient:${id}`,
    });
    return this.buildDetail(patient);
  }

  /**
   * Cadastra o paciente. Idempotente por Idempotency-Key: o que fica guardado é só o id,
   * para não gravar dados pessoais na tabela de idempotência.
   */
  async create(dto: CreatePatientDto, idempotencyKey?: string) {
    const created = await this.idempotency.run(
      currentTenantId(),
      idempotencyKey,
      'POST /patients',
      () => this.createPatient(dto),
    );
    return this.buildDetail(await this.context.find(created.id));
  }

  /** Atualiza o cadastro com controle de versão. Reavalia duplicidade só se a identidade mudou. */
  async update(id: string, dto: UpdatePatientDto) {
    const current = await this.context.findForWrite(id);
    const fields = this.buildFields(dto);
    if (this.identityChanged(fields)) {
      const identity = this.identityOf({
        ...this.currentFields(current),
        ...fields,
      });
      await this.assertNoDuplicates(identity, dto.confirmDuplicate, id);
    }
    if (fields.birthDate) {
      await this.assertGuardianForAge(id, fields.birthDate);
    }
    try {
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.patient.updateMany({
          where: { id, tenantId: current.tenantId, rowVersion: dto.rowVersion },
          data: { ...fields, rowVersion: { increment: 1 } },
        });
        this.orgContext.assertUpdated(result.count);
        await this.audit.record(
          {
            action: 'PATIENT_UPDATED',
            object: `Patient:${id}`,
            changes: { changedFields: Object.keys(fields) },
          },
          tx,
        );
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
    return this.buildDetail(await this.context.find(id));
  }

  /** Inativa ou reativa o paciente (nunca exclui). Inativar exige motivo. */
  async changeStatus(id: string, dto: ChangeStatusDto) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const current = await this.context.find(id);
    assertTransition(PATIENT_TRANSITIONS, current.status, dto.to, 'paciente');
    if (dto.to === 'INACTIVE') {
      OrganizationRules.assertReason(dto.reason);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.patient.update({
        where: { id },
        data: { status: dto.to as PatientStatus, rowVersion: { increment: 1 } },
      });
      await this.history.record(
        {
          tenantId: current.tenantId,
          objectType: 'Patient',
          objectId: id,
          from: current.status,
          to: dto.to,
          reason: dto.reason,
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'PATIENT_STATUS_CHANGED',
          object: `Patient:${id}`,
          changes: { from: current.status, to: dto.to, reason: dto.reason },
        },
        tx,
      );
      await this.events.publish(
        'patient.status_changed',
        { patientId: id, to: dto.to },
        {},
        tx,
      );
    });
    return this.buildDetail(await this.context.find(id));
  }

  /** Possíveis duplicidades para uma identidade informada (consulta antes de cadastrar). */
  async duplicates(query: DuplicateCheckQueryDto) {
    const fields = this.buildFields(query);
    return this.findCandidates(this.identityOf(fields));
  }

  /**
   * Exporta os dados do titular. Exige finalidade (fica na auditoria) e a permissão
   * reforçada patient:export (RN-010).
   */
  async exportData(id: string, dto: ExportPatientDto) {
    const patient = await this.context.find(id);
    const tenantId = currentTenantId();
    const [relatives, insurances, alerts, consents, preferences] =
      await this.prisma.$transaction([
        this.prisma.patientRelative.findMany({
          where: { patientId: id, tenantId },
        }),
        this.prisma.patientInsurance.findMany({
          where: { patientId: id, tenantId },
        }),
        this.prisma.clinicalAlert.findMany({
          where: { patientId: id, tenantId },
        }),
        this.prisma.patientConsent.findMany({
          where: { patientId: id, tenantId },
        }),
        this.prisma.patientPreference.findMany({
          where: { patientId: id, tenantId },
        }),
      ]);
    await this.audit.record({
      action: 'PATIENT_EXPORTED',
      object: `Patient:${id}`,
      changes: { purpose: dto.purpose },
    });
    return {
      exportedAt: new Date(),
      purpose: dto.purpose,
      patient: this.toDetail(patient),
      relatives,
      insurances,
      alerts,
      consents,
      preferences: preferences[0] ?? null,
    };
  }

  /** Linha do tempo cadastral do paciente, montada da auditoria (sem os registros de leitura). */
  async timeline(id: string, query: TimelineQueryDto) {
    await this.context.find(id);
    const where: Prisma.AuditWhereInput = {
      tenantId: currentTenantId(),
      object: `Patient:${id}`,
      action: { not: 'PATIENT_VIEWED' },
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.audit.findMany({
        where,
        orderBy: [{ occurredAt: 'desc' }, { eventId: 'asc' }],
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      this.prisma.audit.count({ where }),
    ]);
    return {
      data: rows.map((row) => ({
        id: row.eventId,
        occurredAt: row.occurredAt,
        action: row.action,
        result: row.result,
        actorRole: row.actorRole,
        changes: row.changes,
      })),
      meta: buildMeta(query.page, query.limit, total),
    };
  }

  /** Executa o cadastro dentro de uma transação (código, paciente, responsável, auditoria e evento). */
  private async createPatient(dto: CreatePatientDto): Promise<{ id: string }> {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const fields = this.buildFields(dto) as PatientFields;
    const minor = PatientRules.isMinor(fields.birthDate);
    const guardian = this.guardianData(dto.guardian, minor);
    await this.assertNoDuplicates(
      this.identityOf(fields),
      dto.confirmDuplicate,
    );
    try {
      return await this.prisma.$transaction(async (tx) => {
        const code = await this.codes.next(tx, org.id, 'patient');
        const patient = await tx.patient.create({
          data: { ...fields, tenantId: org.tenantId, code },
        });
        if (guardian) {
          await tx.patientRelative.create({
            data: {
              ...guardian,
              kind: 'LEGAL_GUARDIAN',
              tenantId: org.tenantId,
              patientId: patient.id,
            },
          });
        }
        await this.audit.record(
          {
            action: 'PATIENT_CREATED',
            object: `Patient:${patient.id}`,
            changes: { code, minor },
          },
          tx,
        );
        await this.events.publish(
          'patient.created',
          { patientId: patient.id, code },
          {},
          tx,
        );
        return { id: patient.id };
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
  }

  /** Valida e normaliza só os campos informados (serve para criar, atualizar e consultar duplicidade). */
  private buildFields(input: {
    name?: string;
    socialName?: string;
    birthDate?: string;
    sex?: string;
    cpf?: string;
    cns?: string;
    email?: string;
    phone?: string;
    zipCode?: string;
    street?: string;
    streetNumber?: string;
    complement?: string;
    district?: string;
    city?: string;
    state?: string;
  }): Partial<PatientFields> {
    const fields: Partial<PatientFields> = {};
    if (input.name !== undefined) {
      fields.name = PatientRules.validateName(input.name);
      fields.searchName = PatientRules.searchKey(fields.name);
    }
    if (input.socialName !== undefined) {
      fields.socialName = PatientRules.validateSocialName(input.socialName);
    }
    if (input.birthDate !== undefined) {
      fields.birthDate = PatientRules.validateBirthDate(input.birthDate);
    }
    if (input.sex !== undefined) {
      fields.sex = PatientRules.validateSex(input.sex);
    }
    if (input.cpf !== undefined) {
      fields.cpf = Cpf.validateOptional(input.cpf);
    }
    if (input.cns !== undefined) {
      fields.cns = Cns.validateOptional(input.cns);
    }
    if (input.email !== undefined) {
      fields.email = this.emailOrNull(input.email);
    }
    if (input.phone !== undefined) {
      fields.phone = Phone.normalizeOptional(input.phone);
    }
    return { ...fields, ...PatientRules.validateAddress(input) };
  }

  /** E-mail opcional: vazio vira nulo; preenchido é validado. */
  private emailOrNull(input: string | null): string | null {
    const text = String(input ?? '').trim();
    if (text.length === 0) {
      return null;
    }
    return OrganizationRules.validateEmail(text);
  }

  /** Menor de idade exige o responsável legal já no cadastro; adulto não precisa. */
  private guardianData(guardian: GuardianDto | undefined, minor: boolean) {
    if (!guardian) {
      RelativeRules.assertMinorHasGuardian(minor, 0);
      return null;
    }
    return RelativeRules.validate({
      kind: 'LEGAL_GUARDIAN',
      relationship: guardian.relationship,
      name: guardian.name,
      phone: guardian.phone,
      cpf: guardian.cpf,
      canConsent: true,
      canViewRecords: true,
      canPickUpDocuments: true,
    });
  }

  /** Ao mudar a data de nascimento para menor de idade, o paciente precisa ter responsável legal ativo. */
  private async assertGuardianForAge(patientId: string, birthDate: Date) {
    const guardians = await this.prisma.patientRelative.count({
      where: {
        tenantId: currentTenantId(),
        patientId,
        kind: 'LEGAL_GUARDIAN',
        active: true,
      },
    });
    RelativeRules.assertMinorHasGuardian(
      PatientRules.isMinor(birthDate),
      guardians,
    );
  }

  /**
   * Bloqueia documento repetido (CPF/CNS) e exige confirmação explícita para
   * duplicidade provável ou possível. Nunca funde cadastros (RN-009).
   */
  private async assertNoDuplicates(
    identity: IdentityData,
    confirmed: boolean | undefined,
    excludeId?: string,
  ) {
    const matches = await this.findCandidates(identity, excludeId);
    const certain = matches.find((match) => match.level === 'CERTAIN');
    if (certain) {
      throw new ConflictError(
        `Já existe paciente com este documento: ${certain.code}.`,
      );
    }
    if (matches.length > 0 && confirmed !== true) {
      const codes = matches.map((match) => match.code).join(', ');
      throw new ConflictError(
        `Possíveis duplicidades: ${codes}. Revise e reenvie com confirmDuplicate=true para cadastrar mesmo assim.`,
      );
    }
  }

  /** Busca cadastros parecidos no tenant e classifica cada um (mais certos primeiro). */
  private async findCandidates(identity: IdentityData, excludeId?: string) {
    const conditions: Prisma.PatientWhereInput[] = [];
    if (identity.cpf) {
      conditions.push({ cpf: identity.cpf });
    }
    if (identity.cns) {
      conditions.push({ cns: identity.cns });
    }
    conditions.push({
      birthDate: identity.birthDate,
      searchName: identity.searchName,
    });
    if (identity.phone) {
      conditions.push({ birthDate: identity.birthDate, phone: identity.phone });
    }
    const where: Prisma.PatientWhereInput = {
      tenantId: currentTenantId(),
      OR: conditions,
    };
    if (excludeId) {
      where.id = { not: excludeId };
    }
    const rows = await this.prisma.patient.findMany({ where, take: 20 });
    const matches: DuplicateCandidate[] = [];
    for (const row of rows) {
      const match = DuplicateDetector.compare(identity, this.identityOf(row));
      if (match) {
        matches.push({
          ...match,
          id: row.id,
          code: row.code,
          name: row.name,
          birthDate: row.birthDate.toISOString().slice(0, 10),
          cpf: Cpf.mask(row.cpf),
        });
      }
    }
    return matches.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
  }

  /** Monta os dados de identidade a partir de campos validados ou de uma linha do banco. */
  private identityOf(source: Partial<PatientFields>): IdentityData {
    if (!source.birthDate || !source.searchName) {
      throw new ValidationError('Nome e data de nascimento são obrigatórios.');
    }
    return {
      cpf: source.cpf ?? null,
      cns: source.cns ?? null,
      searchName: source.searchName,
      birthDate: source.birthDate,
      phone: source.phone ?? null,
    };
  }

  /** Campos atuais da linha do banco, no formato validado. */
  private currentFields(row: Patient): Partial<PatientFields> {
    return {
      cpf: row.cpf,
      cns: row.cns,
      searchName: row.searchName,
      birthDate: row.birthDate,
      phone: row.phone,
    };
  }

  /** Alguma informação de identidade foi alterada? */
  private identityChanged(fields: Partial<PatientFields>): boolean {
    return IDENTITY_FIELDS.some((key) => fields[key] !== undefined);
  }

  /** Condições de busca: nome (sem acento), código, CPF, CNS ou telefone. */
  private searchConditions(q: string): Prisma.PatientWhereInput[] {
    const text = q.trim();
    const digits = text.replace(/\D/g, '');
    const conditions: Prisma.PatientWhereInput[] = [
      { AND: this.nameConditions(text) },
      { code: { startsWith: text.toUpperCase() } },
    ];
    if (digits.length === 11) {
      conditions.push({ cpf: digits });
    }
    if (digits.length === 15) {
      conditions.push({ cns: digits });
    }
    if (digits.length === 10 || digits.length === 11) {
      conditions.push({ phone: digits });
    }
    return conditions;
  }

  /** Nome: cada palavra digitada precisa aparecer no nome (sem acento), em qualquer ordem. */
  private nameConditions(text: string): Prisma.PatientWhereInput[] {
    return PatientRules.searchKey(text)
      .split(' ')
      .map((word) => ({ searchName: { contains: word } }));
  }

  /** Detalhe com alertas clínicos ativos no cabeçalho (RF-PAC-006). */
  private async buildDetail(patient: Patient) {
    const alerts = await this.prisma.clinicalAlert.findMany({
      where: {
        tenantId: patient.tenantId,
        patientId: patient.id,
        status: 'ACTIVE',
      },
      orderBy: [{ severity: 'desc' }, { createdAt: 'desc' }],
    });
    return {
      ...this.toDetail(patient),
      activeAlerts: alerts.map((alert) => ({
        id: alert.id,
        type: alert.type,
        severity: alert.severity,
        description: alert.description,
      })),
    };
  }

  /** Resposta completa (CPF e CNS inteiros). */
  private toDetail(row: Patient) {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      socialName: row.socialName,
      birthDate: row.birthDate.toISOString().slice(0, 10),
      age: PatientRules.ageOn(row.birthDate),
      isMinor: PatientRules.isMinor(row.birthDate),
      sex: row.sex,
      cpf: row.cpf,
      cns: row.cns,
      email: row.email,
      phone: row.phone,
      address: {
        zipCode: row.zipCode,
        street: row.street,
        streetNumber: row.streetNumber,
        complement: row.complement,
        district: row.district,
        city: row.city,
        state: row.state,
      },
      status: row.status,
      rowVersion: row.rowVersion,
      createdAt: row.createdAt,
    };
  }

  /** Resposta de listagem: documentos mascarados (minimização). */
  private toSummary(row: Patient) {
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      socialName: row.socialName,
      birthDate: row.birthDate.toISOString().slice(0, 10),
      age: PatientRules.ageOn(row.birthDate),
      isMinor: PatientRules.isMinor(row.birthDate),
      cpf: Cpf.mask(row.cpf),
      cns: Cns.mask(row.cns),
      phone: row.phone,
      status: row.status,
    };
  }

  /** Converte violação de unicidade (CPF, CNS ou código) em 409 com mensagem clara. */
  private rethrowUnique(error: unknown): never {
    const target = uniqueViolationTarget(error);
    if (target === null) {
      throw error;
    }
    if (target.includes('cpf')) {
      throw new ConflictError('Já existe paciente com este CPF.');
    }
    if (target.includes('cns')) {
      throw new ConflictError('Já existe paciente com este CNS.');
    }
    throw new ConflictError('Cadastro duplicado. Tente novamente.');
  }
}
