import { Module } from '@nestjs/common';
import { CatalogService } from './catalog.service';
import {
  CatalogController,
  UnitCatalogController,
} from '../../apresentation/controllers/catalog.controller';

@Module({
  controllers: [CatalogController, UnitCatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
