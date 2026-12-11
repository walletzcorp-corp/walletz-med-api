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
import { ConsentService } from '../../application/patient/consent.service';
import { RequirePermission } from '../../common/security/decorators';
import {
  ContactPermissionQueryDto,
  GrantConsentDto,
  RevokeConsentDto,
} from '../dto/patient.dto';

@ApiTags('Patient consents')
@ApiBearerAuth()
@Controller('patients/:patientId')
export class ConsentController {
  constructor(private readonly consents: ConsentService) {}

  /** Histórico de consentimentos. */
  @Get('consents')
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Listar consentimentos do paciente' })
  list(@Param('patientId', ParseUUIDPipe) patientId: string) {
    return this.consents.list(patientId);
  }

  /** Registra um consentimento (versão do termo, finalidade, canal e validade). */
  @Post('consents')
  @RequirePermission('patient:consent')
  @ApiOperation({ summary: 'Registrar consentimento' })
  grant(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Body() dto: GrantConsentDto,
  ) {
    return this.consents.grant(patientId, dto);
  }

  /** Bloqueia todo o marketing do paciente. Precisa vir antes de "consents/:consentId". */
  @Post('consents/block-marketing')
  @HttpCode(200)
  @RequirePermission('patient:consent')
  @ApiOperation({ summary: 'Bloquear marketing do paciente' })
  blockMarketing(@Param('patientId', ParseUUIDPipe) patientId: string) {
    return this.consents.blockMarketing(patientId);
  }

  /** Revoga um consentimento ativo. */
  @Post('consents/:consentId/revoke')
  @HttpCode(200)
  @RequirePermission('patient:consent')
  @ApiOperation({ summary: 'Revogar consentimento' })
  revoke(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Param('consentId', ParseUUIDPipe) consentId: string,
    @Body() dto: RevokeConsentDto,
  ) {
    return this.consents.revoke(patientId, consentId, dto);
  }

  /** Pode contatar o paciente neste canal e finalidade? */
  @Get('contact-permission')
  @RequirePermission('patient:read')
  @ApiOperation({ summary: 'Consultar permissão de contato' })
  contactPermission(
    @Param('patientId', ParseUUIDPipe) patientId: string,
    @Query() query: ContactPermissionQueryDto,
  ) {
    return this.consents.contactPermission(patientId, query);
  }
}
