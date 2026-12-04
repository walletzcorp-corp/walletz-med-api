import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenantId } from '../../common/context/request-context';
import {
  ConflictError,
  ValidationError,
} from '../../common/errors/common.errors';
import {
  assertTransition,
  ORGANIZATION_TRANSITIONS,
} from '../../common/state/state-machine';
import { OrganizationRules } from '../../entities/organization.entity';
import { UnitRules } from '../../entities/unit.entity';
import { AuditService } from '../shared/audit.service';
import { DomainEventsService } from '../shared/domain-events.service';
import { OrgContextService } from '../shared/org-context.service';
import { StatusHistoryService } from '../shared/status-history.service';
import {
  ChangeStatusDto,
  UpdateOrganizationDto,
} from '../../apresentation/dto/organization.dto';
import { CnpjLookupService } from './cnpj-lookup';

const TRACKED_FIELDS = [
  'legalName',
  'tradeName',
  'cnpjDigits',
  'taxProfile',
  'regionalConfigId',
  'contactEmail',
  'contactPhone',
  'website',
  'zipCode',
  'street',
  'streetNumber',
  'complement',
  'district',
  'city',
  'state',
] as const;

/** Casos de uso da organização do tenant ativo. */
@Injectable()
export class OrganizationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
    private readonly audit: AuditService,
    private readonly history: StatusHistoryService,
    private readonly events: DomainEventsService,
    private readonly cnpjLookup: CnpjLookupService,
  ) {}

  /** Devolve a organização do tenant ativo com a configuração regional. */
  async get() {
    return this.orgContext.currentOrganization();
  }

  /**
   * Atualiza dados, marca e configuração regional com controle de versão.
   * Registra em auditoria somente os campos que mudaram.
   */
  async update(dto: UpdateOrganizationDto) {
    const current = await this.orgContext.currentOrganization();
    OrganizationRules.assertEditable(current.status);
    const data = await this.buildUpdateData(dto, current.addressSource);
    const changes = this.diff(current, data);

    try {
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.organization.updateMany({
          where: {
            id: current.id,
            tenantId: current.tenantId,
            rowVersion: dto.rowVersion,
          },
          data: { ...data, rowVersion: { increment: 1 } },
        });
        this.orgContext.assertUpdated(result.count);
        await this.audit.record(
          {
            action: 'ORGANIZATION_UPDATED',
            object: `Organization:${current.id}`,
            changes,
          },
          tx,
        );
        await this.events.publish(
          'organization.updated',
          { organizationId: current.id, fields: Object.keys(changes) },
          {},
          tx,
        );
      });
    } catch (error) {
      this.rethrowUnique(error);
    }
    return this.orgContext.currentOrganization();
  }

  /**
   * Muda o estado da organização (Rascunho → Em validação → Ativa → Suspensa → Encerrada).
   * Exige motivo em suspensão/encerramento e checklist para ativar.
   */
  async changeStatus(dto: ChangeStatusDto) {
    const current = await this.orgContext.currentOrganization();
    assertTransition(
      ORGANIZATION_TRANSITIONS,
      current.status,
      dto.to,
      'organização',
    );
    if (dto.to === 'SUSPENDED' || dto.to === 'CLOSED') {
      OrganizationRules.assertReason(dto.reason);
    }
    if (dto.to === 'ACTIVE' && current.status === 'VALIDATING') {
      this.assertReadyToActivate(current);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: current.id },
        data: { status: dto.to as any, rowVersion: { increment: 1 } },
      });
      await this.history.record(
        {
          tenantId: current.tenantId,
          objectType: 'Organization',
          objectId: current.id,
          from: current.status,
          to: dto.to,
          reason: dto.reason,
        },
        tx,
      );
      await this.audit.record(
        {
          action: 'ORGANIZATION_STATUS_CHANGED',
          object: `Organization:${current.id}`,
          changes: { from: current.status, to: dto.to, reason: dto.reason },
        },
        tx,
      );
      await this.events.publish(
        'organization.status_changed',
        { organizationId: current.id, from: current.status, to: dto.to },
        {},
        tx,
      );
    });
    return this.orgContext.currentOrganization();
  }

  /** Histórico de estados da organização do tenant ativo. */
  async getHistory() {
    const organization = await this.orgContext.currentOrganization();
    return this.history.list(
      currentTenantId(),
      'Organization',
      organization.id,
    );
  }

  /** Consulta cadastral de CNPJ (validação matemática + provedor externo configurável). */
  lookupCnpj(cnpj: string) {
    return this.cnpjLookup.lookup(cnpj);
  }

  /** Converte o DTO em dados de persistência, validando e normalizando cada campo informado. */
  private async buildUpdateData(
    dto: UpdateOrganizationDto,
    addressSource: string,
  ): Promise<Prisma.OrganizationUncheckedUpdateManyInput> {
    const data: Record<string, unknown> = {};
    if (dto.legalName !== undefined) {
      data.legalName = OrganizationRules.requireText(
        dto.legalName,
        'Razão social',
      );
    }
    if (dto.tradeName !== undefined) {
      data.tradeName = OrganizationRules.requireText(
        dto.tradeName,
        'Nome fantasia',
      );
    }
    if (dto.cnpj !== undefined) {
      data.cnpjDigits = OrganizationRules.normalizeCnpj(dto.cnpj);
    }
    if (dto.taxProfile !== undefined) {
      data.taxProfile = dto.taxProfile;
    }
    if (dto.regionalConfigId !== undefined) {
      await this.assertRegionalConfig(dto.regionalConfigId);
      data.regionalConfigId = dto.regionalConfigId;
    }
    const contact = OrganizationRules.validateContact({
      contactEmail: dto.contactEmail,
      contactPhone: dto.contactPhone,
      website: dto.website,
    });
    const address = this.buildAddressData(dto, addressSource);
    return {
      ...data,
      ...contact,
      ...address,
    } as Prisma.OrganizationUncheckedUpdateManyInput;
  }

  /**
   * Endereço editável somente quando foi informado manualmente. Dados vindos da consulta
   * oficial de CNPJ são somente leitura (a tentativa de alterar é recusada).
   */
  private buildAddressData(
    dto: UpdateOrganizationDto,
    addressSource: string,
  ): Record<string, string | null> {
    const fields = [
      'zipCode',
      'street',
      'streetNumber',
      'complement',
      'district',
      'city',
      'state',
    ] as const;
    const data: Record<string, string | null> = {};
    for (const field of fields) {
      const value = dto[field];
      if (value === undefined) {
        continue;
      }
      if (addressSource === 'CNPJ_LOOKUP') {
        throw new ConflictError(
          'O endereço veio da consulta oficial de CNPJ e não pode ser editado.',
        );
      }
      data[field] = value.trim() || null;
    }
    if (data.state) {
      data.state = UnitRules.normalizeUf(data.state);
    }
    return data;
  }

  /** Confere se a configuração regional existe e está ativa. */
  private async assertRegionalConfig(id: string): Promise<void> {
    const config = await this.prisma.regionalConfiguration.findUnique({
      where: { id },
    });
    if (!config || !config.active) {
      throw new ValidationError(
        'Configuração regional inválida ou indisponível.',
      );
    }
  }

  /** Checklist de ativação da organização: dados fiscais, contato e configuração regional. */
  private assertReadyToActivate(org: {
    legalName: string;
    tradeName: string;
    contactEmail: string | null;
  }): void {
    const pending: string[] = [];
    if (!org.legalName) pending.push('razão social');
    if (!org.tradeName) pending.push('nome fantasia');
    if (!org.contactEmail) pending.push('e-mail de contato');
    if (pending.length > 0) {
      throw new ValidationError(
        `Não é possível ativar. Pendências: ${pending.join(', ')}.`,
      );
    }
  }

  /** Calcula, para os campos alterados, o valor anterior e o novo. */
  private diff(
    current: Record<string, any>,
    data: Record<string, any>,
  ): Record<string, unknown> {
    const changes: Record<string, unknown> = {};
    for (const field of TRACKED_FIELDS) {
      if (data[field] !== undefined && data[field] !== current[field]) {
        changes[field] = { from: current[field], to: data[field] };
      }
    }
    return changes;
  }

  /** Converte violação de unicidade (CNPJ/domínio) em conflito sem revelar o outro cadastro. */
  private rethrowUnique(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictError('CNPJ ou domínio não disponível para cadastro.');
    }
    throw error;
  }
}
