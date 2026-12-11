import { Module } from '@nestjs/common';
import { OrganizationService } from './organization.service';
import {
  BrasilApiCnpjProvider,
  CNPJ_LOOKUP_PROVIDER,
  CnpjLookupProvider,
  CnpjLookupService,
  DisabledCnpjProvider,
} from './cnpj-lookup';
import { OrganizationController } from '../../apresentation/controllers/organization.controller';
import { TenantsController } from '../../apresentation/controllers/tenants.controller';
import { RegionalConfigurationController } from '../../apresentation/controllers/regional-configuration.controller';
import { AuditController } from '../../apresentation/controllers/audit.controller';
import { TenantsService } from '../tenant/tenants.service';
import { RegionalConfigurationService } from '../regional.configuration/regional.configuration.service';

/** Seleciona o provedor de consulta de CNPJ por variável de ambiente (CNPJ_LOOKUP_PROVIDER). */
function selectProvider(): CnpjLookupProvider {
  if (process.env.CNPJ_LOOKUP_PROVIDER === 'none') {
    return new DisabledCnpjProvider();
  }
  return new BrasilApiCnpjProvider();
}

@Module({
  controllers: [
    OrganizationController,
    TenantsController,
    RegionalConfigurationController,
    AuditController,
  ],
  providers: [
    OrganizationService,
    TenantsService,
    RegionalConfigurationService,
    { provide: CNPJ_LOOKUP_PROVIDER, useFactory: selectProvider },
    {
      provide: CnpjLookupService,
      useFactory: (provider: CnpjLookupProvider) =>
        new CnpjLookupService(provider),
      inject: [CNPJ_LOOKUP_PROVIDER],
    },
  ],
  exports: [CnpjLookupService],
})
export class OrganizationModule {}
