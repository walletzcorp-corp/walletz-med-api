import { Injectable } from '@nestjs/common';
import {
  AlertSeverity,
  AlertStatus,
  AlertType,
  ClinicalAlert,
} from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  currentContext,
  currentTenantId,
} from '../../common/context/request-context';
import { NotFoundError } from '../../common/errors/common.errors';
import { ClinicalAlertRules } from '../../entities/clinical-alert';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import {
  CreateAlertDto,
  ResolveAlertDto,
} from '../../apresentation/dto/patient.dto';
import { PatientContextService } from './patient-context.service';

/** Alergias, condições e avisos do cabeçalho clínico. Resolver não apaga o registro (RF-PAC-006). */
@Injectable()
export class ClinicalAlertService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: PatientContextService,
    private readonly audit: AuditService,
    private readonly events: DomainEventsService,
  ) {}

  /** Lista os alertas do paciente; sem filtro devolve ativos e resolvidos. */
  async list(patientId: string, status?: string) {
    await this.context.find(patientId);
    const rows = await this.prisma.clinicalAlert.findMany({
      where: {
        tenantId: currentTenantId(),
        patientId,
        status: status as AlertStatus | undefined,
      },
      orderBy: [{ status: 'asc' }, { severity: 'desc' }, { createdAt: 'desc' }],
    });
    return rows.map((row) => this.toResponse(row));
  }

  /** Registra um alerta clínico. */
  async create(patientId: string, dto: CreateAlertDto) {
    const patient = await this.context.findForWrite(patientId);
    const data = ClinicalAlertRules.validate(
      dto.type,
      dto.severity,
      dto.description,
    );
    const created = await this.prisma.$transaction(async (tx) => {
      const row = await tx.clinicalAlert.create({
        data: {
          tenantId: patient.tenantId,
          patientId,
          type: data.type as AlertType,
          severity: data.severity as AlertSeverity,
          description: data.description,
          recordedBy: currentContext().identity?.userId ?? null,
        },
      });
      await this.audit.record(
        {
          action: 'ALERT_CREATED',
          object: `Patient:${patientId}`,
          changes: { alertId: row.id, type: row.type, severity: row.severity },
        },
        tx,
      );
      await this.events.publish(
        'patient.alert_created',
        { patientId, alertId: row.id, severity: row.severity },
        {},
        tx,
      );
      return row;
    });
    return this.toResponse(created);
  }

  /** Marca o alerta como resolvido, com a nota de resolução. O histórico permanece. */
  async resolve(patientId: string, alertId: string, dto: ResolveAlertDto) {
    await this.context.findForWrite(patientId);
    const current = await this.prisma.clinicalAlert.findFirst({
      where: { id: alertId, patientId, tenantId: currentTenantId() },
    });
    if (!current) {
      throw new NotFoundError('Alerta');
    }
    ClinicalAlertRules.assertResolvable(current.status);
    const resolved = await this.prisma.$transaction(async (tx) => {
      const row = await tx.clinicalAlert.update({
        where: { id: alertId },
        data: {
          status: 'RESOLVED',
          resolvedAt: new Date(),
          resolvedBy: currentContext().identity?.userId ?? null,
          resolutionNote: dto.note,
        },
      });
      await this.audit.record(
        {
          action: 'ALERT_RESOLVED',
          object: `Patient:${patientId}`,
          changes: { alertId },
        },
        tx,
      );
      return row;
    });
    return this.toResponse(resolved);
  }

  /** Resposta do alerta. */
  private toResponse(row: ClinicalAlert) {
    return {
      id: row.id,
      type: row.type,
      severity: row.severity,
      description: row.description,
      status: row.status,
      createdAt: row.createdAt,
      resolvedAt: row.resolvedAt,
      resolutionNote: row.resolutionNote,
    };
  }
}
