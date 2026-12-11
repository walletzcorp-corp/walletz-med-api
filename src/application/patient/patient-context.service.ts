import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { currentTenantId } from '../../common/context/request-context';
import { NotFoundError } from '../../common/errors/common.errors';
import { OrganizationRules } from '../../entities/organization.entity';
import { PatientRules } from '../../entities/patient.entity';
import { OrgContextService } from '../shared/org-context.service';

/** Localiza o paciente do tenant ativo e valida se ele aceita alterações. Usado por todos os serviços do módulo. */
@Injectable()
export class PatientContextService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orgContext: OrgContextService,
  ) {}

  /** Busca o paciente do tenant ativo; outro tenant ou inexistente responde 404 (sem revelar existência). */
  async find(id: string) {
    const patient = await this.prisma.patient.findFirst({
      where: { id, tenantId: currentTenantId() },
    });
    if (!patient) {
      throw new NotFoundError('Paciente');
    }
    return patient;
  }

  /** Para escrita: a organização precisa estar Ativa e o paciente também. */
  async findForWrite(id: string) {
    const org = await this.orgContext.currentOrganization();
    OrganizationRules.assertAllowsBusinessOperations(org.status);
    const patient = await this.find(id);
    PatientRules.assertActive(patient.status);
    return patient;
  }
}
