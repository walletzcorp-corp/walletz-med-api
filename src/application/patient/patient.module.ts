import { Module } from '@nestjs/common';
import { PatientController } from '../../apresentation/controllers/patient.controller';
import { PatientRelativeController } from '../../apresentation/controllers/patient-relative.controller';
import { PatientInsuranceController } from '../../apresentation/controllers/patient-insurance.controller';
import { ClinicalAlertController } from '../../apresentation/controllers/clinical-alert.controller';
import { ConsentController } from '../../apresentation/controllers/consent.controller';
import { PatientContextService } from './patient-context.service';
import { PatientService } from './patient.service';
import { PatientRelativeService } from './patient-relative.service';
import { PatientInsuranceService } from './patient-insurance.service';
import { ClinicalAlertService } from './clinical-alert.service';
import { ConsentService } from './consent.service';
import { PatientPreferenceService } from './patient-preference.service';

/** Módulo 2 — Pacientes e consentimentos. */
@Module({
  controllers: [
    PatientController,
    PatientRelativeController,
    PatientInsuranceController,
    ClinicalAlertController,
    ConsentController,
  ],
  providers: [
    PatientContextService,
    PatientService,
    PatientRelativeService,
    PatientInsuranceService,
    ClinicalAlertService,
    ConsentService,
    PatientPreferenceService,
  ],
})
export class PatientModule {}
