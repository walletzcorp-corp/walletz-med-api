import { Type } from 'class-transformer';
import {
  IsDateString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from './pagination.dto';

export const ASSIGNABLE_ROLES = [
  'ORG_ADMIN',
  'UNIT_MANAGER',
  'TECH_RESPONSIBLE',
  'PROFESSIONAL',
  'RECEPTION',
  'FINANCE_STOCK',
  'AUDITOR',
];

export class InviteUserDto {
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsIn(ASSIGNABLE_ROLES)
  role!: string;

  @IsOptional()
  @IsUUID()
  unitId?: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}

export class AddMembershipDto {
  @IsIn(ASSIGNABLE_ROLES)
  role!: string;

  @IsOptional()
  @IsUUID()
  unitId?: string;

  @IsOptional()
  @IsDateString()
  startsAt?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}

export class UpdateMembershipDto {
  @IsOptional()
  @IsIn(['ACTIVE', 'SUSPENDED', 'ENDED'])
  status?: string;

  @IsOptional()
  @IsDateString()
  endsAt?: string;
}

export class ListUsersQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(['INVITED', 'ACTIVE', 'BLOCKED', 'CLOSED'])
  status?: string;
}

/** Confirmação de segurança para promover um usuário a administrador. */
export class PromoteAdminDto {
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason!: string;
}
