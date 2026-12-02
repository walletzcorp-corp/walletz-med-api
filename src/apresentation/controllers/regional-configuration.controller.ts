import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RegionalConfigurationService } from '../../application/regional.configuration/regional.configuration.service';
import { RequirePermission } from '../../common/security/decorators';

@ApiTags('Regional Configurations')
@Controller('regional-configurations')
export class RegionalConfigurationController {
  constructor(private readonly service: RegionalConfigurationService) {}

  /** Configurações regionais ativas (idioma, fuso e moeda) para escolher no cadastro. */
  @Get()
  @RequirePermission('regional:read')
  @ApiOperation({ summary: 'Listar configurações regionais' })
  findAll() {
    return this.service.findAllActive();
  }
}
