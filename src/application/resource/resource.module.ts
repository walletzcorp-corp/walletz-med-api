import { Module } from '@nestjs/common';
import { ResourceService } from './resource.service';
import { ResourceController } from '../../apresentation/controllers/resource.controller';

@Module({ controllers: [ResourceController], providers: [ResourceService] })
export class ResourceModule {}
