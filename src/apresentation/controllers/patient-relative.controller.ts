import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PatientRelativeService } from '../../application/patient/patient-relative.service';
import { RequirePermission } from '../../common/security/decorators';
import {
  CreateRelativeDto,
  EndRelativeDto,
  UpdateRelativeDto,
} from '../dto/patient.dto';

@ApiTags('Patient relatives')
@ApiBearerAuth()
@Controller('patients/:patientId/relatives')
export class PatientRelativeController {
  constructor(private readonly relatives: PatientRelativeService) {}

  /** Lista responsáveis, contatos de emergência e acompanhantes. */
  @Get()
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Listar vínculos do paciente' })
  list(@Param('patientId', ParseUUIDPipe) patientId: string) {
    return this.relatives.list(patientId);
  }

  /** Cadastra um vínculo. */
  @Post()
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Cadastrar vínculo do paciente' })
  create(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Body() dto: CreateRelativeDto,
  ) {
    return this.relatives.create(patientId, dto);
  }

  /** Atualiza dados e autorizações do vínculo. */
  @Patch(':relativeId')
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Atualizar vínculo do paciente' })
  update(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Param('relativeId', ParseUUIDPipe) relativeId: string,
    @Body() dto: UpdateRelativeDto,
  ) {
    return this.relatives.update(patientId, relativeId, dto);
  }

  /** Encerra o vínculo (não exclui). */
  @Post(':relativeId/end')
  @HttpCode(200)
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Encerrar vínculo do paciente' })
  end(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Param('relativeId', ParseUUIDPipe) relativeId: string,
    @Body() dto: EndRelativeDto,
  ) {
    return this.relatives.end(patientId, relativeId, dto);
  }
}
