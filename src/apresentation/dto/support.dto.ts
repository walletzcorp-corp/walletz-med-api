import {
  IsDateString,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RequestSupportDto {
  @IsUUID()
  tenantId!: string;

  @IsString()
  @MinLength(5)
  @MaxLength(500)
  reason!: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsDateString()
  endsAt!: string;

  /** READ (padrão) = consulta; WRITE = consulta + alteração de cadastros. */
  @IsOptional()
  @IsIn(['READ', 'WRITE'])
  accessMode?: 'READ' | 'WRITE';
}
