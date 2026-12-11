import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../dto/pagination.dto';
import { TenantsService } from '../../application/tenant/tenants.service';
import { RequirePermission } from '../../common/security/decorators';
import {
  CreateTenantDto,
  UpdateTenantStatusDto,
} from '../dto/organization.dto';

/** Filtros dos logs administrativos (painel ADM). */
class PlatformAuditQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  tenantId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  from?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  to?: string;
}

/** Provisionamento de tenants: exclusivo do administrador da plataforma. */
@ApiTags('Tenants')
@ApiBearerAuth()
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenants: TenantsService) {}

  /** Provisiona tenant + organização + primeiro administrador (idempotente por Idempotency-Key). */
  @Post()
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Provisionar tenant e organização' })
  create(
    @Body() dto: CreateTenantDto,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.tenants.create(dto, key);
  }

  /** Lista tenants provisionados. */
  @Get()
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Listar tenants' })
  list() {
    return this.tenants.list();
  }

  /** Consulta de CNPJ para preencher o cadastro da organização (razão social e endereço). */
  @Get('cnpj-lookup/:cnpj')
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Consultar CNPJ (painel ADM)' })
  lookup(@Param('cnpj') cnpj: string) {
    return this.tenants.lookupCnpj(cnpj);
  }

  /** Logs administrativos de todas as organizações. */
  @Get('audit/logs')
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Logs administrativos (painel ADM)' })
  auditLogs(@Query() query: PlatformAuditQueryDto) {
    return this.tenants.auditLogs(query);
  }

  /** Histórico de estados da organização e de suas unidades. */
  @Get(':id/history')
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Histórico de estados (painel ADM)' })
  history(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenants.stateHistory(id);
  }

  /** Convites da organização (e-mail, validade e status). */
  @Get(':id/invites')
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Listar convites da organização (painel ADM)' })
  invites(@Param('id', ParseUUIDPipe) id: string) {
    return this.tenants.listInvites(id);
  }

  /** Reenvia um convite: novo link e o anterior deixa de valer. */
  @Post(':id/invites/:inviteId/resend')
  @HttpCode(200)
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Reenviar convite (painel ADM)' })
  resendInvite(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('inviteId', ParseUUIDPipe) inviteId: string,
  ) {
    return this.tenants.resendInvite(id, inviteId);
  }

  /** Suspende ou reativa um tenant. */
  @Patch(':id/status')
  @HttpCode(200)
  @RequirePermission('tenant:provision')
  @ApiOperation({ summary: 'Suspender/reativar tenant' })
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTenantStatusDto,
  ) {
    return this.tenants.updateStatus(id, dto);
  }
}
