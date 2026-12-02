import { Module } from '@nestjs/common';
import { UnitService } from './unit.service';
import { UnitController } from '../../apresentation/controllers/unit.controller';

@Module({
  controllers: [UnitController],
  providers: [UnitService],
  exports: [UnitService],
})
export class UnitModule {}
