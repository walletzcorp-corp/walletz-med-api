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
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CatalogService } from '../../application/catalog/catalog.service';
import { RequirePermission } from '../../common/security/decorators';
import {
  CreatePriceDto,
  CreateServiceDto,
  ListServicesQueryDto,
  PublishServiceDto,
  UpdateServiceDto,
} from '../dto/catalog.dto';

@ApiTags('Catalog')
@Controller('catalog/services')
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  /** Lista versões do catálogo. */
  @Get()
  @RequirePermission('catalog:read')
  @ApiOperation({ summary: 'Listar catálogo' })
  list(@Query() query: ListServicesQueryDto) {
    return this.catalog.list(query);
  }

  /** Cria serviço (versão 1). */
  @Post()
  @RequirePermission('catalog:write')
  @ApiOperation({ summary: 'Criar serviço' })
  create(@Body() dto: CreateServiceDto) {
    return this.catalog.create(dto);
  }

  /** Detalhe da versão. */
  @Get(':id')
  @RequirePermission('catalog:read')
  @ApiOperation({ summary: 'Obter serviço' })
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.get(id);
  }

  /** Edita rascunho. */
  @Patch(':id')
  @RequirePermission('catalog:write')
  @ApiOperation({ summary: 'Atualizar rascunho' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateServiceDto,
  ) {
    return this.catalog.update(id, dto);
  }

  /** Adiciona preço. */
  @Post(':id/prices')
  @RequirePermission('catalog:write')
  @ApiOperation({ summary: 'Adicionar preço' })
  addPrice(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePriceDto,
  ) {
    return this.catalog.addPrice(id, dto);
  }

  /** Aprova versão. */
  @Post(':id/approve')
  @HttpCode(200)
  @RequirePermission('catalog:publish')
  @ApiOperation({ summary: 'Aprovar versão' })
  approve(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.approve(id);
  }

  /** Publica versão aprovada. */
  @Post(':id/publish')
  @HttpCode(200)
  @RequirePermission('catalog:publish')
  @ApiOperation({ summary: 'Publicar versão' })
  publish(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PublishServiceDto,
  ) {
    return this.catalog.publish(id, dto);
  }

  /** Cria nova versão a partir da publicada. */
  @Post(':id/new-version')
  @RequirePermission('catalog:write')
  @ApiOperation({ summary: 'Nova versão' })
  newVersion(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.newVersion(id);
  }

  /** Histórico da versão. */
  @Get(':id/history')
  @RequirePermission('catalog:read')
  @ApiOperation({ summary: 'Histórico da versão' })
  history(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalog.getHistory(id);
  }
}
