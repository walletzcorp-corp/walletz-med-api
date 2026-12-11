import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Put,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ResourceService } from '../../application/resource/resource.service';
import { RequirePermission } from '../../common/security/decorators';
import { ChangeStatusDto } from '../dto/organization.dto';
import {
  CreateResourceDto,
  ListResourcesQueryDto,
  SetSharedUnitsDto,
  UpdateResourceDto,
} from '../dto/resource.dto';

@ApiTags('Resources')
@ApiBearerAuth()
@Controller('resources')
export class ResourceController {
  constructor(private readonly resources: ResourceService) {}

  /** Lista recursos. */
  @Get()
  @RequirePermission('resource:read')
  @ApiOperation({ summary: 'Listar recursos' })
  list(@Query() query: ListResourcesQueryDto) {
    return this.resources.list(query);
  }

  /** Cria recurso. */
  @Post()
  @RequirePermission('resource:write')
  @ApiOperation({ summary: 'Criar recurso' })
  create(@Body() dto: CreateResourceDto) {
    return this.resources.create(dto);
  }

  /** Detalhe do recurso. */
  @Get(':id')
  @RequirePermission('resource:read')
  @ApiOperation({ summary: 'Obter recurso' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.resources.get(id);
  }

  /** Atualiza recurso. */
  @Patch(':id')
  @RequirePermission('resource:write')
  @ApiOperation({ summary: 'Atualizar recurso' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateResourceDto,
  ) {
    return this.resources.update(id, dto);
  }

  /** Muda estado do recurso. */
  @Post(':id/status')
  @HttpCode(200)
  @RequirePermission('resource:write')
  @ApiOperation({ summary: 'Mudar estado do recurso' })
  changeStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.resources.changeStatus(id, dto);
  }

  /** Define as unidades que compartilham o recurso (mesma organização). */
  @Put(':id/shared-units')
  @RequirePermission('resource:write')
  @ApiOperation({ summary: 'Compartilhar recurso com outras unidades' })
  setSharedUnits(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetSharedUnitsDto,
  ) {
    return this.resources.setSharedUnits(id, dto.unitIds);
  }

  /** Histórico do recurso. */
  @Get(':id/history')
  @RequirePermission('resource:read')
  @ApiOperation({ summary: 'Histórico do recurso' })
  history(@Param('id', ParseUUIDPipe) id: string) {
    return this.resources.getHistory(id);
  }
}
