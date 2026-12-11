import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from './pagination.dto';

export const COUNCILS = [
  'CRM',
  'CRO',
  'CRP',
  'CRN',
  'COREN',
  'CREFITO',
  'CRF',
  'CREFONO',
  'CREF',
  'OUTRO',
];

export class CreateProfessionalDto {
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @IsIn(COUNCILS)
  councilType!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(20)
  councilNumber!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2)
  councilUf!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  specialtyIds?: string[];

  @IsOptional()
  @IsUUID()
  userId?: string;
}

export class UpdateProfessionalDto {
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
  @IsArray()
  @ArrayMaxSize(20)
  @IsUUID('all', { each: true })
  specialtyIds?: string[];

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: string;
}

export class ListProfessionalsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(['ACTIVE', 'INACTIVE'])
  status?: string;

  /** Somente profissionais com vínculo na unidade informada. */
  @IsOptional()
  @IsUUID()
  unitId?: string;
}

export class CreateLinkDto {
  @IsUUID()
  unitId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  function!: string;

  @IsDateString()
  startsAt!: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}

export class ExpiringQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  days?: number;
}

export class EligibilityQueryDto {
  @IsUUID()
  unitId!: string;

  @IsOptional()
  @IsDateString()
  at?: string;
}

/** Especialidade: o código (ESP-0001...) é gerado pelo servidor. */
export class SpecialtyDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
}

export class UpdateSpecialtyDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  active?: boolean;
}
