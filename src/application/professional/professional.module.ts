import { Module } from '@nestjs/common';
import { ProfessionalService } from './professional.service';
import { LinkLifecycleService } from './link-lifecycle.service';
import { ProfessionalController } from '../../apresentation/controllers/professional.controller';

@Module({
  controllers: [ProfessionalController],
  providers: [ProfessionalService, LinkLifecycleService],
  exports: [LinkLifecycleService],
})
export class ProfessionalModule {}
