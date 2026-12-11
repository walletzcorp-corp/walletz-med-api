import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from './pagination.dto';

/** Criação de item do catálogo: o código é gerado pelo servidor. */
export class CreateServiceDto {
  @IsIn(['SERVICE', 'PROCEDURE'])
  kind!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(1440)
  durationMinutes!: number;

  @IsOptional()
  @IsUUID()
  specialtyId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  requirements?: string;
}

export class UpdateServiceDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(5)
  @Max(1440)
  durationMinutes?: number;

  @IsOptional()
  @IsUUID()
  specialtyId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  requirements?: string;
}

export class PublishServiceDto {
  @IsOptional()
  @IsDateString()
  validFrom?: string;
}

export class CreatePriceDto {
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  payerType!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100_000_000)
  amountCents!: number;

  @IsDateString()
  validFrom!: string;

  @IsOptional()
  @IsDateString()
  validTo?: string;
}

export class ListServicesQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(['SERVICE', 'PROCEDURE'])
  kind?: string;

  @IsOptional()
  @IsIn(['DRAFT', 'APPROVED', 'PUBLISHED', 'SUPERSEDED'])
  status?: string;
}

/** Configuração do item na unidade: disponibilidade e preço próprio (em centavos). */
export class UnitCatalogItemDto {
  @IsBoolean()
  available!: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(100000000)
  priceCents?: number;
}
