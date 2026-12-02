import { Type } from 'class-transformer';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const TAX_PROFILES = [
  'SIMPLES_NACIONAL',
  'LUCRO_PRESUMIDO',
  'LUCRO_REAL',
  'MEI',
];

export class CreateTenantDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  legalName!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  tradeName!: string;

  @IsString()
  @MaxLength(25)
  cnpj!: string;

  @IsIn(TAX_PROFILES)
  taxProfile!: string;

  @IsUUID()
  regionalConfigId!: string;

  @IsEmail()
  @MaxLength(254)
  contactEmail!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  adminName!: string;

  @IsEmail()
  @MaxLength(254)
  adminEmail!: string;
}

export class UpdateTenantStatusDto {
  @IsIn(['ACTIVE', 'SUSPENDED'])
  status!: string;

  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}

export class UpdateOrganizationDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  rowVersion!: number;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  legalName?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  tradeName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(25)
  cnpj?: string;

  @IsOptional()
  @IsIn(TAX_PROFILES)
  taxProfile?: string;

  @IsOptional()
  @IsUUID()
  regionalConfigId?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  contactEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  contactPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(7)
  brandPrimaryColor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  brandLogoUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(253)
  customDomain?: string;
}

export class ChangeStatusDto {
  @IsString()
  @MaxLength(20)
  to!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
