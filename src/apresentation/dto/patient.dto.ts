import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from './pagination.dto';

/** Responsável legal informado junto ao cadastro do paciente menor de idade. */
export class GuardianDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsString()
  @MaxLength(40)
  relationship!: string;

  @IsString()
  @MaxLength(20)
  phone!: string;

  @IsOptional()
  @IsString()
  @MaxLength(14)
  cpf?: string;
}

/** Endereço opcional compartilhado por criação e atualização. */
class PatientAddressDto {
  @IsOptional()
  @IsString()
  @MaxLength(9)
  zipCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  street?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  streetNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  complement?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  district?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  state?: string;
}

export class CreatePatientDto extends PatientAddressDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  socialName?: string;

  @IsDateString()
  birthDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  sex?: string;

  @IsOptional()
  @IsString()
  @MaxLength(14)
  cpf?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  cns?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  /** Obrigatório quando o paciente é menor de 18 anos. */
  @IsOptional()
  @ValidateNested()
  @Type(() => GuardianDto)
  guardian?: GuardianDto;

  /** Confirma que o usuário revisou as possíveis duplicidades e quer cadastrar mesmo assim. */
  @IsOptional()
  @IsBoolean()
  confirmDuplicate?: boolean;
}

export class UpdatePatientDto extends PatientAddressDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rowVersion!: number;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  socialName?: string;

  @IsOptional()
  @IsDateString()
  birthDate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  sex?: string;

  @IsOptional()
  @IsString()
  @MaxLength(14)
  cpf?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  cns?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsBoolean()
  confirmDuplicate?: boolean;
}

export class ListPatientsQueryDto extends PaginationQueryDto {
  /** Nome (sem acento), CPF, CNS, telefone ou código PAC-0001. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: string;
}

export class DuplicateCheckQueryDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsDateString()
  birthDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(14)
  cpf?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  cns?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;
}

export class ExportPatientDto {
  /** Finalidade/base legal da exportação; fica registrada na auditoria (RN-010). */
  @IsString()
  @MinLength(10)
  @MaxLength(300)
  purpose!: string;
}

export class SavePreferencesDto {
  @IsOptional()
  @IsIn(['WHATSAPP', 'SMS', 'EMAIL', 'PHONE', 'PORTAL'])
  preferredChannel?: string;

  @IsOptional()
  @IsString({ each: true })
  @MaxLength(60, { each: true })
  accessibilityNeeds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  communicationNotes?: string;
}

export class CreateRelativeDto {
  @IsIn(['LEGAL_GUARDIAN', 'EMERGENCY_CONTACT', 'COMPANION'])
  kind!: string;

  @IsString()
  @MaxLength(40)
  relationship!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(14)
  cpf?: string;

  @IsOptional()
  @IsBoolean()
  canConsent?: boolean;

  @IsOptional()
  @IsBoolean()
  canViewRecords?: boolean;

  @IsOptional()
  @IsBoolean()
  canPickUpDocuments?: boolean;
}

export class EndRelativeDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class CreateInsuranceDto {
  @IsString()
  @MaxLength(100)
  insurerName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  planName?: string;

  @IsString()
  @MaxLength(40)
  cardNumber!: string;

  @IsOptional()
  @IsDateString()
  validUntil?: string;
}

export class UpdateInsuranceDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  planName?: string;

  @IsOptional()
  @IsDateString()
  validUntil?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class CreateAlertDto {
  @IsIn(['ALLERGY', 'CONDITION', 'WARNING'])
  type!: string;

  @IsIn(['LOW', 'MEDIUM', 'HIGH'])
  severity!: string;

  @IsString()
  @MaxLength(300)
  description!: string;
}

export class ResolveAlertDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  note!: string;
}

export class GrantConsentDto {
  @IsString()
  @MaxLength(30)
  purpose!: string;

  @IsString()
  @MaxLength(20)
  channel!: string;

  @IsString()
  @MaxLength(40)
  termVersion!: string;

  @IsOptional()
  @IsDateString()
  validUntil?: string;

  /** Obrigatório quando o paciente é menor de idade: responsável legal que consentiu. */
  @IsOptional()
  @IsString()
  @MaxLength(36)
  grantedByRelativeId?: string;
}

export class RevokeConsentDto {
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}

export class ContactPermissionQueryDto {
  @IsIn(['CARE', 'MARKETING'])
  kind!: string;

  @IsString()
  @MaxLength(20)
  channel!: string;
}

export class TimelineQueryDto extends PaginationQueryDto {}

export class UpdateRelativeDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  relationship?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string;

  @IsOptional()
  @IsBoolean()
  canConsent?: boolean;

  @IsOptional()
  @IsBoolean()
  canViewRecords?: boolean;

  @IsOptional()
  @IsBoolean()
  canPickUpDocuments?: boolean;
}
