import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { AuditService } from '../../application/shared/audit.service';
import { currentTenantId } from '../../common/context/request-context';
import { RequirePermission } from '../../common/security/decorators';
import { PaginationQueryDto } from '../dto/pagination.dto';

class AuditQueryDto extends PaginationQueryDto {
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

/** Consulta de auditoria. Somente leitura: não há rotas de escrita. */
@ApiTags('Audit')
@ApiBearerAuth()
@Controller('audit')
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  /** Eventos do tenant ativo, mais recentes primeiro. */
  @Get()
  @RequirePermission('audit:read')
  @ApiOperation({ summary: 'Consultar auditoria' })
  list(@Query() query: AuditQueryDto) {
    return this.audit.list(currentTenantId(), query);
  }
}
