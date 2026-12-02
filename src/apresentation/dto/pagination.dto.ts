import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  @ApiPropertyOptional({
    description: 'Número da página (começa em 1)',
    example: 1,
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({
    description: 'Quantidade de itens por página',
    example: 10,
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 10;
}

export class PaginationMetaDto {
  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 10 })
  limit!: number;

  @ApiProperty({ example: 42, description: 'Total de registros' })
  total!: number;

  @ApiProperty({ example: 5, description: 'Total de páginas' })
  totalPages!: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMetaDto;
}

/** Monta o bloco "meta" de uma resposta paginada. */
export function buildMeta(
  page: number,
  limit: number,
  total: number,
): PaginationMetaDto {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}
