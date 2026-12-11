import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ClinicalAlertService } from '../../application/patient/clinical-alert.service';
import { RequirePermission } from '../../common/security/decorators';
import { CreateAlertDto, ResolveAlertDto } from '../dto/patient.dto';

class ListAlertsQueryDto {
  @IsOptional()
  @IsIn(['ACTIVE', 'RESOLVED'])
  status?: string;
}

@ApiTags('Clinical alerts')
@ApiBearerAuth()
@Controller('patients/:patientId/alerts')
export class ClinicalAlertController {
  constructor(private readonly alerts: ClinicalAlertService) {}

  /** Lista alertas clínicos (alergias, condições e avisos). */
  @Get()
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Listar alertas clínicos do paciente' })
  list(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Query() query: ListAlertsQueryDto,
  ) {
    return this.alerts.list(patientId, query.status);
  }

  /** Registra alerta clínico (ato assistencial). */
  @Post()
  @RequirePermission('patient:alert')
  @ApiOperation({ summary: 'Registrar alerta clínico' })
  create(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Body() dto: CreateAlertDto,
  ) {
    return this.alerts.create(patientId, dto);
  }

  /** Resolve o alerta (mantém o histórico). */
  @Post(':alertId/resolve')
  @HttpCode(200)
  @RequirePermission('patient:alert')
  @ApiOperation({ summary: 'Resolver alerta clínico' })
  resolve(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Param('alertId', ParseUUIDPipe) alertId: string,
    @Body() dto: ResolveAlertDto,
  ) {
    return this.alerts.resolve(patientId, alertId, dto);
  }
}
