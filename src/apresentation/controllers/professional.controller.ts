import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ProfessionalService } from '../../application/professional/professional.service';
import { RequirePermission } from '../../common/security/decorators';
import { ChangeStatusDto } from '../dto/organization.dto';
import {
  CreateLinkDto,
  CreateProfessionalDto,
  EligibilityQueryDto,
  ExpiringQueryDto,
  ListProfessionalsQueryDto,
  SpecialtyDto,
  UpdateProfessionalDto,
  UpdateSpecialtyDto,
} from '../dto/professional.dto';

@ApiTags('Professionals')
@ApiBearerAuth()
@Controller()
export class ProfessionalController {
  constructor(private readonly professionals: ProfessionalService) {}

  /** Lista profissionais. */
  @Get('professionals')
  @RequirePermission('professional:read')
  @ApiOperation({ summary: 'Listar profissionais' })
  list(@Query() query: ListProfessionalsQueryDto) {
    return this.professionals.list(query);
  }

  /** Cadastra profissional e credencial. */
  @Post('professionals')
  @RequirePermission('professional:write')
  @ApiOperation({ summary: 'Cadastrar profissional' })
  create(@Body() dto: CreateProfessionalDto) {
    return this.professionals.create(dto);
  }

  /** Vínculos que vencem em breve (alerta). */
  @Get('links/expiring')
  @RequirePermission('link:manage')
  @ApiOperation({ summary: 'Vínculos a vencer' })
  expiring(@Query() query: ExpiringQueryDto) {
    return this.professionals.expiring(query.days ?? 30);
  }

  /** Detalhe do profissional. */
  @Get('professionals/:id')
  @RequirePermission('professional:read')
  @ApiOperation({ summary: 'Obter profissional' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.professionals.get(id);
  }

  /** Atualiza profissional. */
  @Patch('professionals/:id')
  @RequirePermission('professional:write')
  @ApiOperation({ summary: 'Atualizar profissional' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProfessionalDto,
  ) {
    return this.professionals.update(id, dto);
  }

  /** Vínculos do profissional. */
  @Get('professionals/:id/links')
  @RequirePermission('professional:read')
  @ApiOperation({ summary: 'Listar vínculos' })
  links(@Param('id', ParseUUIDPipe) id: string) {
    return this.professionals.listLinks(id);
  }

  /** Cria vínculo com unidade. */
  @Post('professionals/:id/links')
  @RequirePermission('link:manage')
  @ApiOperation({ summary: 'Criar vínculo' })
  createLink(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateLinkDto,
  ) {
    return this.professionals.createLink(id, dto);
  }

  /** Muda estado do vínculo. */
  @Post('links/:id/status')
  @HttpCode(200)
  @RequirePermission('link:manage')
  @ApiOperation({ summary: 'Mudar estado do vínculo' })
  linkStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.professionals.changeLinkStatus(id, dto);
  }

  /** Elegibilidade para atos dependentes numa unidade e instante. */
  @Get('professionals/:id/eligibility')
  @RequirePermission('professional:read')
  @ApiOperation({ summary: 'Elegibilidade do profissional' })
  eligibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EligibilityQueryDto,
  ) {
    return this.professionals.eligibility(
      id,
      query.unitId,
      new Date(query.at ?? Date.now()),
    );
  }

  /** Lista especialidades. */
  @Get('specialties')
  @RequirePermission('catalog:read')
  @ApiOperation({ summary: 'Listar especialidades' })
  specialties() {
    return this.professionals.listSpecialties();
  }

  /** Cria especialidade. */
  @Post('specialties')
  @RequirePermission('catalog:write')
  @ApiOperation({ summary: 'Criar especialidade' })
  createSpecialty(@Body() dto: SpecialtyDto) {
    return this.professionals.createSpecialty(dto);
  }

  /** Atualiza especialidade. */
  @Patch('specialties/:id')
  @RequirePermission('catalog:write')
  @ApiOperation({ summary: 'Atualizar especialidade' })
  updateSpecialty(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpecialtyDto,
  ) {
    return this.professionals.updateSpecialty(id, dto);
  }
}
