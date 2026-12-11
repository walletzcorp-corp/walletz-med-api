import { Injectable } from '@nestjs/common';
import { PatientInsurance } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { uniqueViolationTarget } from '../../prisma/prisma-errors';
import { currentTenantId } from '../../common/context/request-context';
import {
  ConflictError,
  NotFoundError,
} from '../../common/errors/common.errors';
import { InsuranceRules } from '../../entities/patient-insurance';
import { AuditService } from '../shared/audit.service';
import {
  CreateInsuranceDto,
  UpdateInsuranceDto,
} from '../../apresentation/dto/patient.dto';
import { PatientContextService } from './patient-context.service';

/** Convênios, planos e carteirinhas do paciente (RF-PAC-003). */
@Injectable()
export class PatientInsuranceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: PatientContextService,
    private readonly audit: AuditService,
  ) {}

  /** Lista as carteirinhas do paciente, marcando as vencidas. */
  async list(patientId: string) {
    await this.context.find(patientId);
    const rows = await this.prisma.patientInsurance.findMany({
      where: { tenantId: currentTenantId(), patientId },
      orderBy: [{ active: 'desc' }, { createdAt: 'asc' }],
    });
    return rows.map((row) => this.toResponse(row));
  }

  /** Cadastra convênio, plano e carteirinha. A mesma carteirinha não se repete no paciente. */
  async create(patientId: string, dto: CreateInsuranceDto) {
    const patient = await this.context.findForWrite(patientId);
    const data = InsuranceRules.validate(
      dto.insurerName,
      dto.planName,
      dto.cardNumber,
    );
    const validUntil = InsuranceRules.validateValidUntil(dto.validUntil);
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.patientInsurance.create({
          data: { ...data, validUntil, tenantId: patient.tenantId, patientId },
        });
        await this.audit.record(
          {
            action: 'INSURANCE_CREATED',
            object: `Patient:${patientId}`,
            changes: { insuranceId: row.id, insurerName: row.insurerName },
          },
          tx,
        );
        return row;
      });
      return this.toResponse(created);
    } catch (error) {
      if (uniqueViolationTarget(error) !== null) {
        throw new ConflictError(
          'Esta carteirinha já está cadastrada para o paciente.',
        );
      }
      throw error;
    }
  }

  /** Atualiza plano, validade ou situação (ativa/inativa). */
  async update(
    patientId: string,
    insuranceId: string,
    dto: UpdateInsuranceDto,
  ) {
    await this.context.findForWrite(patientId);
    const current = await this.prisma.patientInsurance.findFirst({
      where: { id: insuranceId, patientId, tenantId: currentTenantId() },
    });
    if (!current) {
      throw new NotFoundError('Convênio');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.patientInsurance.update({
        where: { id: insuranceId },
        data: {
          planName: dto.planName?.trim(),
          validUntil:
            InsuranceRules.validateValidUntil(dto.validUntil) ?? undefined,
          active: dto.active,
        },
      });
      await this.audit.record(
        {
          action: 'INSURANCE_UPDATED',
          object: `Patient:${patientId}`,
          changes: { insuranceId, changedFields: Object.keys(dto) },
        },
        tx,
      );
      return row;
    });
    return this.toResponse(updated);
  }

  /** Resposta da carteirinha, com indicação de vencida. */
  private toResponse(row: PatientInsurance) {
    return {
      id: row.id,
      insurerName: row.insurerName,
      planName: row.planName,
      cardNumber: row.cardNumber,
      validUntil: row.validUntil,
      expired: InsuranceRules.isExpired(row.validUntil),
      active: row.active,
    };
  }
}
