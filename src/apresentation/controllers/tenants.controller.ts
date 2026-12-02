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
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TenantsService } from '../../application/tenant/tenants.service';
import { RequirePermission } from '../../common/security/decorators';
import {
  CreateTenantDto,
  UpdateTenantStatusDto,
} from '../dto/organization.dto';

/** Provisionamento de tenants: exclusivo do administrador da plataforma. */
@ApiTags('Tenants')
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
