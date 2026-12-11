import { Injectable } from '@nestjs/common';
import { PatientConsent } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  currentContext,
  currentTenantId,
} from '../../common/context/request-context';
import { NotFoundError } from '../../common/errors/common.errors';
import {
  ConsentRules,
  ContactKind,
  ContactPolicy,
} from '../../entities/consent.entity';
import { PatientRules } from '../../entities/patient.entity';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import {
  ContactPermissionQueryDto,
  GrantConsentDto,
  RevokeConsentDto,
} from '../../apresentation/dto/patient.dto';
import { PatientContextService } from './patient-context.service';

/**
 * Consentimentos por finalidade, canal, versão do termo e validade (RF-PAC-008 e 011).
 * Cada consentimento é um registro; revogar ou substituir muda o status e nunca apaga.
 */
@Injectable()
export class ConsentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: PatientContextService,
    private readonly audit: AuditService,
    private readonly events: DomainEventsService,
  ) {}

  /** Histórico completo de consentimentos do paciente, do mais novo ao mais antigo. */
  async list(patientId: string) {
    await this.context.find(patientId);
    const rows = await this.prisma.patientConsent.findMany({
      where: { tenantId: currentTenantId(), patientId },
      orderBy: { grantedAt: 'desc' },
    });
    return rows.map((row) => this.toResponse(row));
  }

  /**
   * Registra um consentimento. O anterior da mesma finalidade e canal fica "substituído".
   * Paciente menor de idade só consente por responsável legal autorizado.
   */
  async grant(patientId: string, dto: GrantConsentDto) {
    const patient = await this.context.findForWrite(patientId);
    const purpose = ConsentRules.validatePurpose(dto.purpose);
    const channel = ConsentRules.validateChannel(dto.channel);
    const termVersion = ConsentRules.validateTermVersion(dto.termVersion);
    const validUntil = ConsentRules.validateValidUntil(dto.validUntil);
    const guardian = await this.findGuardian(
      patientId,
      dto.grantedByRelativeId,
    );
    ConsentRules.assertGrantedByAuthorized(
      PatientRules.isMinor(patient.birthDate),
      guardian,
    );
    const created = await this.prisma.$transaction(async (tx) => {
      await tx.patientConsent.updateMany({
        where: {
          tenantId: patient.tenantId,
          patientId,
          purpose,
          channel,
          status: 'GRANTED',
        },
        data: { status: 'SUPERSEDED' },
      });
      const row = await tx.patientConsent.create({
        data: {
          tenantId: patient.tenantId,
          patientId,
          purpose,
          channel,
          termVersion,
          validUntil,
          grantedByRelativeId: guardian?.id ?? null,
          collectedBy: currentContext().identity?.userId ?? null,
        },
      });
      await this.audit.record(
        {
          action: 'CONSENT_GRANTED',
          object: `Patient:${patientId}`,
          changes: { consentId: row.id, purpose, channel, termVersion },
        },
        tx,
      );
      await this.events.publish(
        'patient.consent_changed',
        { patientId, purpose, channel, status: 'GRANTED' },
        {},
        tx,
      );
      return row;
    });
    return this.toResponse(created);
  }

  /**
   * Revoga um consentimento ativo, com motivo. Revogar nunca é bloqueado por
   * paciente inativo: é um direito do titular.
   */
  async revoke(patientId: string, consentId: string, dto: RevokeConsentDto) {
    await this.context.find(patientId);
    const current = await this.prisma.patientConsent.findFirst({
      where: { id: consentId, patientId, tenantId: currentTenantId() },
    });
    if (!current) {
      throw new NotFoundError('Consentimento');
    }
    ConsentRules.assertRevocable(current.status);
    const revoked = await this.prisma.$transaction(async (tx) => {
      const row = await tx.patientConsent.update({
        where: { id: consentId },
        data: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedBy: currentContext().identity?.userId ?? null,
          revokedReason: dto.reason,
        },
      });
      await this.audit.record(
        {
          action: 'CONSENT_REVOKED',
          object: `Patient:${patientId}`,
          changes: {
            consentId,
            purpose: current.purpose,
            channel: current.channel,
            reason: dto.reason,
          },
        },
        tx,
      );
      await this.events.publish(
        'patient.consent_changed',
        {
          patientId,
          purpose: current.purpose,
          channel: current.channel,
          status: 'REVOKED',
        },
        {},
        tx,
      );
      return row;
    });
    return this.toResponse(revoked);
  }

  /**
   * Bloqueia todo o marketing do paciente (revoga os consentimentos de marketing ativos).
   * Não afeta a comunicação assistencial (RN-003).
   */
  async blockMarketing(patientId: string) {
    await this.context.find(patientId);
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.patientConsent.updateMany({
        where: {
          tenantId: currentTenantId(),
          patientId,
          purpose: 'MARKETING',
          status: 'GRANTED',
        },
        data: {
          status: 'REVOKED',
          revokedAt: new Date(),
          revokedBy: currentContext().identity?.userId ?? null,
          revokedReason: 'Bloqueio de marketing solicitado',
        },
      });
      await this.audit.record(
        {
          action: 'MARKETING_BLOCKED',
          object: `Patient:${patientId}`,
          changes: { revoked: updated.count },
        },
        tx,
      );
      await this.events.publish(
        'patient.consent_changed',
        { patientId, purpose: 'MARKETING', status: 'REVOKED' },
        {},
        tx,
      );
      return updated;
    });
    return { revoked: result.count };
  }

  /** Pode contatar o paciente por este canal e finalidade? Usado por Agenda e CRM antes de enviar. */
  async contactPermission(patientId: string, query: ContactPermissionQueryDto) {
    await this.context.find(patientId);
    const channel = ConsentRules.validateChannel(query.channel);
    const consents = await this.prisma.patientConsent.findMany({
      where: {
        tenantId: currentTenantId(),
        patientId,
        purpose: 'MARKETING',
        channel,
        status: 'GRANTED',
      },
    });
    return ContactPolicy.decide(query.kind as ContactKind, channel, consents);
  }

  /** Responsável informado como quem consentiu: precisa ser do mesmo paciente e do mesmo tenant. */
  private async findGuardian(patientId: string, relativeId?: string) {
    if (!relativeId) {
      return null;
    }
    const relative = await this.prisma.patientRelative.findFirst({
      where: { id: relativeId, patientId, tenantId: currentTenantId() },
    });
    if (!relative) {
      throw new NotFoundError('Responsável');
    }
    return relative;
  }

  /** Resposta do consentimento, com indicação de vigência atual. */
  private toResponse(row: PatientConsent) {
    return {
      id: row.id,
      purpose: row.purpose,
      channel: row.channel,
      termVersion: row.termVersion,
      status: row.status,
      effective: ConsentRules.isEffective(row),
      grantedAt: row.grantedAt,
      validUntil: row.validUntil,
      grantedByRelativeId: row.grantedByRelativeId,
      revokedAt: row.revokedAt,
      revokedReason: row.revokedReason,
    };
  }
}
