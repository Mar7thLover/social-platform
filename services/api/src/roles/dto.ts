import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsHexColor,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import { COMMUNITY_PERMISSIONS, type CommunityPermission } from '@social/types';

export class CreateRoleDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name!: string;

  @IsOptional()
  @IsHexColor()
  color?: string;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(COMMUNITY_PERMISSIONS.length)
  @IsIn(COMMUNITY_PERMISSIONS, { each: true })
  permissions?: CommunityPermission[];
}

export class UpdateRoleDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name?: string;

  // Pass null to clear the color; omit to leave unchanged.
  @IsOptional()
  @IsHexColor()
  color?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @ArrayMaxSize(COMMUNITY_PERMISSIONS.length)
  @IsIn(COMMUNITY_PERMISSIONS, { each: true })
  permissions?: CommunityPermission[];
}

class ReorderEntry {
  @IsUUID()
  id!: string;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  position!: number;
}

export class ReorderRolesDto {
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => ReorderEntry)
  order!: ReorderEntry[];
}
