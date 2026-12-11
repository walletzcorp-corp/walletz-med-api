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
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { PatientPreferenceService } from '../../application/patient/patient-preference.service';
import { PatientService } from '../../application/patient/patient.service';
import { RequirePermission } from '../../common/security/decorators';
import { ChangeStatusDto } from '../dto/organization.dto';
import {
  CreatePatientDto,
  DuplicateCheckQueryDto,
  ExportPatientDto,
  ListPatientsQueryDto,
  SavePreferencesDto,
  TimelineQueryDto,
  UpdatePatientDto,
} from '../dto/patient.dto';

@ApiTags('Patients')
@ApiBearerAuth()
@Controller('patients')
export class PatientController {
  constructor(
    private readonly patients: PatientService,
    private readonly preferences: PatientPreferenceService,
  ) {}

  /** Lista pacientes (documentos mascarados). */
  @Get()
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Listar pacientes' })
  list(@Query() query: ListPatientsQueryDto) {
    return this.patients.list(query);
  }

  /** Cadastra paciente (idempotente por Idempotency-Key). */
  @Post()
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Cadastrar paciente' })
  create(
    @Body() dto: CreatePatientDto,
    @Headers('idempotency-key') key?: string,
  ) {
    return this.patients.create(dto, key);
  }

  /** Possíveis duplicidades antes de cadastrar. Precisa vir antes de ":id". */
  @Get('duplicates')
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Verificar possíveis duplicidades' })
  duplicates(@Query() query: DuplicateCheckQueryDto) {
    return this.patients.duplicates(query);
  }

  /** Detalhe do paciente (leitura auditada). */
  @Get(':id')
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Obter paciente' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.patients.get(id);
  }

  /** Atualiza o cadastro (controle de versão). */
  @Patch(':id')
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Atualizar paciente' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePatientDto,
  ) {
    return this.patients.update(id, dto);
  }

  /** Inativa ou reativa o paciente. */
  @Post(':id/status')
  @HttpCode(200)
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Inativar ou reativar paciente' })
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.patients.changeStatus(id, dto);
  }

  /** Linha do tempo cadastral (da auditoria). */
  @Get(':id/timeline')
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Linha do tempo do paciente' })
  timeline(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: TimelineQueryDto,
  ) {
    return this.patients.timeline(id, query);
  }

  /** Exporta os dados do titular (finalidade obrigatória, auditada). */
  @Post(':id/export')
  @HttpCode(200)
  @RequirePermission('patient:export')
  @ApiOperation({ summary: 'Exportar dados do paciente' })
  exportData(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExportPatientDto,
  ) {
    return this.patients.exportData(id, dto);
  }

  /** Preferências de acessibilidade e comunicação. */
  @Get(':id/preferences')
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Obter preferências do paciente' })
  getPreferences(@Param('id', ParseUUIDPipe) id: string) {
    return this.preferences.get(id);
  }

  /** Salva as preferências do paciente. */
  @Put(':id/preferences')
  @RequirePermission('patient:write')
  @ApiOperation({ summary: 'Salvar preferências do paciente' })
  savePreferences(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SavePreferencesDto,
  ) {
    return this.preferences.save(id, dto);
  }
}
