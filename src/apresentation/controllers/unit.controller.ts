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
import { UnitService } from '../../application/unit/unit.service';
import { RequirePermission } from '../../common/security/decorators';
import { ChangeStatusDto } from '../dto/organization.dto';
import {
  CreateUnitDto,
  ListUnitsQueryDto,
  UpdateUnitDto,
} from '../dto/unit.dto';

@ApiTags('Units')
@ApiBearerAuth()
@Controller('units')
export class UnitController {
  constructor(private readonly units: UnitService) {}

  /** Lista unidades visíveis ao ator, com busca, filtro e paginação. */
  @Get()
  @RequirePermission('unit:read')
  @ApiOperation({ summary: 'Listar unidades' })
  list(@Query() query: ListUnitsQueryDto) {
    return this.units.list(query);
  }

  /** Cria unidade em Rascunho (idempotente por Idempotency-Key). */
  @Post()
  @RequirePermission('unit:write')
  @ApiOperation({ summary: 'Criar unidade' })
  create(@Body() dto: CreateUnitDto, @Headers('idempotency-key') key?: string) {
    return this.units.create(dto, key);
  }

  /** Detalhe da unidade. */
  @Get(':id')
  @RequirePermission('unit:read')
  @ApiOperation({ summary: 'Obter unidade' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.units.get(id);
  }

  /** Atualiza a unidade (controle de versão). */
  @Patch(':id')
  @RequirePermission('unit:write')
  @ApiOperation({ summary: 'Atualizar unidade' })
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUnitDto) {
    return this.units.update(id, dto);
  }

  /** Ativa, bloqueia ou inativa a unidade. */
  @Post(':id/status')
  @HttpCode(200)
  @RequirePermission('unit:status')
  @ApiOperation({ summary: 'Mudar estado da unidade' })
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.units.changeStatus(id, dto);
  }

  /** Histórico de estados da unidade. */
  @Get(':id/history')
  @RequirePermission('unit:read')
  @ApiOperation({ summary: 'Histórico da unidade' })
  history(@Param('id', ParseUUIDPipe) id: string) {
    return this.units.getHistory(id);
  }
}
