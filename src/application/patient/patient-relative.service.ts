import { Injectable } from '@nestjs/common';
import { PatientRelative } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenantId } from '../../common/context/request-context';
import {
  ConflictError,
  NotFoundError,
} from '../../common/errors/common.errors';
import { PatientRules } from '../../entities/patient.entity';
import { RelativeRules } from '../../entities/patient-relative';
import { AuditService } from '../shared/audit.service';
import {
  CreateRelativeDto,
  EndRelativeDto,
  UpdateRelativeDto,
} from '../../apresentation/dto/patient.dto';
import { PatientContextService } from './patient-context.service';

/** Responsáveis legais, contatos de emergência e acompanhantes, com autorizações por vínculo (RF-PAC-002 e 013). */
@Injectable()
export class PatientRelativeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: PatientContextService,
    private readonly audit: AuditService,
  ) {}

  /** Lista os vínculos do paciente (ativos primeiro). */
  async list(patientId: string) {
    await this.context.find(patientId);
    const rows = await this.prisma.patientRelative.findMany({
      where: { tenantId: currentTenantId(), patientId },
      orderBy: [{ active: 'desc' }, { createdAt: 'asc' }],
    });
    return rows.map((row) => this.toResponse(row));
  }

  /** Cadastra um vínculo (responsável, contato de emergência ou acompanhante). */
  async create(patientId: string, dto: CreateRelativeDto) {
    const patient = await this.context.findForWrite(patientId);
    const data = RelativeRules.validate(dto);
    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.patientRelative.create({
        data: {
          ...data,
          kind: dto.kind as PatientRelative['kind'],
          tenantId: patient.tenantId,
          patientId,
        },
      });
      await this.audit.record(
        {
          action: 'RELATIVE_CREATED',
          object: `Patient:${patientId}`,
          changes: { relativeId: row.id, kind: row.kind },
        },
        tx,
      );
      return row;
    });
    return this.toResponse(created);
  }

  /** Atualiza parentesco, nome, telefone e autorizações. O tipo do vínculo não muda. */
  async update(patientId: string, relativeId: string, dto: UpdateRelativeDto) {
    await this.context.findForWrite(patientId);
    const current = await this.findActive(patientId, relativeId);
    const data = RelativeRules.validate({
      kind: current.kind,
      relationship: dto.relationship ?? current.relationship,
      name: dto.name ?? current.name,
      phone: dto.phone ?? current.phone,
      cpf: current.cpf,
      canConsent: dto.canConsent ?? current.canConsent,
      canViewRecords: dto.canViewRecords ?? current.canViewRecords,
      canPickUpDocuments: dto.canPickUpDocuments ?? current.canPickUpDocuments,
    });
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.patientRelative.update({
        where: { id: relativeId },
        data: {
          relationship: data.relationship,
          name: data.name,
          phone: data.phone,
          canConsent: data.canConsent,
          canViewRecords: data.canViewRecords,
          canPickUpDocuments: data.canPickUpDocuments,
        },
      });
      await this.audit.record(
        {
          action: 'RELATIVE_UPDATED',
          object: `Patient:${patientId}`,
          changes: { relativeId, changedFields: Object.keys(dto) },
        },
        tx,
      );
      return row;
    });
    return this.toResponse(updated);
  }

  /**
   * Encerra o vínculo (o registro permanece). O último responsável legal de um
   * paciente menor de idade não pode ser encerrado.
   */
  async end(patientId: string, relativeId: string, dto: EndRelativeDto) {
    const patient = await this.context.findForWrite(patientId);
    const current = await this.findActive(patientId, relativeId);
    if (current.kind === 'LEGAL_GUARDIAN') {
      await this.assertOtherGuardianExists(
        patient.birthDate,
        patientId,
        relativeId,
      );
    }
    const ended = await this.prisma.$transaction(async (tx) => {
      const row = await tx.patientRelative.update({
        where: { id: relativeId },
        data: { active: false, endedAt: new Date() },
      });
      await this.audit.record(
        {
          action: 'RELATIVE_ENDED',
          object: `Patient:${patientId}`,
          changes: { relativeId, reason: dto.reason },
        },
        tx,
      );
      return row;
    });
    return this.toResponse(ended);
  }

  /** Menor de idade precisa continuar com ao menos um responsável legal ativo. */
  private async assertOtherGuardianExists(
    birthDate: Date,
    patientId: string,
    excludingId: string,
  ) {
    const others = await this.prisma.patientRelative.count({
      where: {
        tenantId: currentTenantId(),
        patientId,
        kind: 'LEGAL_GUARDIAN',
        active: true,
        id: { not: excludingId },
      },
    });
    RelativeRules.assertMinorHasGuardian(
      PatientRules.isMinor(birthDate),
      others,
    );
  }

  /** Busca o vínculo ativo do paciente ou responde 404/409. */
  private async findActive(patientId: string, relativeId: string) {
    const row = await this.prisma.patientRelative.findFirst({
      where: { id: relativeId, patientId, tenantId: currentTenantId() },
    });
    if (!row) {
      throw new NotFoundError('Vínculo');
    }
    if (!row.active) {
      throw new ConflictError('Este vínculo já foi encerrado.');
    }
    return row;
  }

  /** Resposta do vínculo. */
  private toResponse(row: PatientRelative) {
    return {
      id: row.id,
      kind: row.kind,
      relationship: row.relationship,
      name: row.name,
      phone: row.phone,
      canConsent: row.canConsent,
      canViewRecords: row.canViewRecords,
      canPickUpDocuments: row.canPickUpDocuments,
      active: row.active,
      endedAt: row.endedAt,
    };
  }
}
