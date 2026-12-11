import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { SharedModule } from './application/shared/shared.module';
import { AuthModule } from './application/auth/auth.module';
import { OrganizationModule } from './application/organization/organization.module';
import { UnitModule } from './application/unit/unit.module';
import { UserModule } from './application/user/user.module';
import { ProfessionalModule } from './application/professional/professional.module';
import { ResourceModule } from './application/resource/resource.module';
import { CatalogModule } from './application/catalog/catalog.module';
import { SupportModule } from './application/support/support.module';
import { PatientModule } from './application/patient/patient.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    SharedModule,
    AuthModule,
    OrganizationModule,
    UnitModule,
    UserModule,
    ProfessionalModule,
    ResourceModule,
    CatalogModule,
    SupportModule,
    PatientModule,
  ],
})
export class AppModule {}
