import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PatientInsuranceService } from '../../application/patient/patient-insurance.service';
import { RequirePermission } from '../../common/security/decorators';
import { CreateInsuranceDto, UpdateInsuranceDto } from '../dto/patient.dto';

@ApiTags('Patient insurances')
@ApiBearerAuth()
@Controller('patients/:patientId/insurances')
export class PatientInsuranceController {
  constructor(private readonly insurances: PatientInsuranceService) {}

  /** Lista convênios e carteirinhas. */
  @Get()
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Listar convênios do paciente' })
  list(@Param('patientId', ParseUUIDPipe) patientId: string) {
    return this.insurances.list(patientId);
  }

  /** Cadastra convênio e carteirinha. */
  @Post()
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Cadastrar convênio do paciente' })
  create(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Body() dto: CreateInsuranceDto,
  ) {
    return this.insurances.create(patientId, dto);
  }

  /** Atualiza plano, validade ou situação. */
  @Patch(':insuranceId')
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Atualizar convênio do paciente' })
  update(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Param('insuranceId', ParseUUIDPipe) insuranceId: string,
    @Body() dto: UpdateInsuranceDto,
  ) {
    return this.insurances.update(patientId, insuranceId, dto);
  }
}
