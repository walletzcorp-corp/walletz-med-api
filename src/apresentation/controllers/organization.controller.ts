import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrganizationService } from '../../application/organization/organization.service';
import { RequirePermission } from '../../common/security/decorators';
import {
  ChangeStatusDto,
  UpdateOrganizationDto,
} from '../dto/organization.dto';

/** Organização do tenant ativo (o tenant vem da sessão, nunca do cliente). */
@ApiTags('Organization')
@ApiBearerAuth()
@Controller('organization')
export class OrganizationController {
  constructor(private readonly organization: OrganizationService) {}

  /** Dados da organização atual. */
  @Get()
  @RequirePermission('org:read')
  @ApiOperation({ summary: 'Obter organização' })
  get() {
    return this.organization.get();
  }

  /** Atualiza dados fiscais, marca e configuração regional (controle de versão). */
  @Patch()
  @RequirePermission('org:write')
  @ApiOperation({ summary: 'Atualizar organização' })
  update(@Body() dto: UpdateOrganizationDto) {
    return this.organization.update(dto);
  }

  /** Muda o estado da organização (ação crítica: MFA quando habilitado). */
  @Post('status')
  @HttpCode(200)
  @RequirePermission('org:status')
  @ApiOperation({ summary: 'Mudar estado da organização' })
  changeStatus(@Body() dto: ChangeStatusDto) {
    return this.organization.changeStatus(dto);
  }

  /** Histórico de estados. */
  @Get('history')
  @RequirePermission('org:read')
  @ApiOperation({ summary: 'Histórico da organização' })
  history() {
    return this.organization.getHistory();
  }

  /** Consulta cadastral de CNPJ: validação matemática + provedor externo. */
  @Get('cnpj-lookup/:cnpj')
  @ApiOperation({ summary: 'Consultar CNPJ' })
  lookup(@Param('cnpj') cnpj: string) {
    console.log(cnpj);
    return this.organization.lookupCnpj(cnpj);
  }
}
