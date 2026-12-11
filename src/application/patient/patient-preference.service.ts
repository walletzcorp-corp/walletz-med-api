import { Injectable } from '@nestjs/common';
import { PatientPreference } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenantId } from '../../common/context/request-context';
import { AuditService } from '../shared/audit.service';
import { SavePreferencesDto } from '../../apresentation/dto/patient.dto';
import { PatientContextService } from './patient-context.service';

/** Preferências de acessibilidade, comunicação e acolhimento (RF-PAC-015). */
@Injectable()
export class PatientPreferenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly context: PatientContextService,
    private readonly audit: AuditService,
  ) {}

  /** Preferências do paciente (vazias quando ainda não foram registradas). */
  async get(patientId: string) {
    await this.context.find(patientId);
    const row = await this.prisma.patientPreference.findFirst({
      where: { patientId, tenantId: currentTenantId() },
    });
    return this.toResponse(row);
  }

  /** Cria ou substitui as preferências do paciente. */
  async save(patientId: string, dto: SavePreferencesDto) {
    const patient = await this.context.findForWrite(patientId);
    const data = {
      preferredChannel: dto.preferredChannel ?? null,
      accessibilityNeeds: this.cleanList(dto.accessibilityNeeds),
      communicationNotes: dto.communicationNotes?.trim() || null,
    };
    const saved = await this.prisma.$transaction(async (tx) => {
      const row = await tx.patientPreference.upsert({
        where: { patientId },
        create: { ...data, patientId, tenantId: patient.tenantId },
        update: data,
      });
      await this.audit.record(
        {
          action: 'PREFERENCES_SAVED',
          object: `Patient:${patientId}`,
          changes: { changedFields: Object.keys(dto) },
        },
        tx,
      );
      return row;
    });
    return this.toResponse(saved);
  }

  /** Lista sem itens vazios nem repetidos. */
  private cleanList(items: string[] | undefined): string[] {
    const cleaned = (items ?? []).map((item) => item.trim()).filter(Boolean);
    return [...new Set(cleaned)];
  }

  /** Resposta das preferências (padrão vazio quando não existem). */
  private toResponse(row: PatientPreference | null) {
    if (!row) {
      return {
        preferredChannel: null,
        accessibilityNeeds: [],
        communicationNotes: null,
      };
    }
    return {
      preferredChannel: row.preferredChannel,
      accessibilityNeeds: row.accessibilityNeeds,
      communicationNotes: row.communicationNotes,
    };
  }
}
