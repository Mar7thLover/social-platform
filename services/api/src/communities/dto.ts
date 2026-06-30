import { IsBoolean, IsIn, IsOptional, IsString, IsUrl, Matches, MaxLength } from 'class-validator';
import {
  CHANNEL_TYPES,
  MEMBERSHIP_ROLES,
  type ChannelType,
  type MembershipRole,
} from '@social/types';

export class CreateCommunityDto {
  @IsString()
  @Matches(/^[a-z0-9_-]{2,32}$/, {
    message: 'slug must be 2-32 chars of lowercase letters, numbers, hyphen or underscore',
  })
  slug!: string;

  @IsString()
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn(['public', 'restricted', 'private'])
  visibility?: 'public' | 'restricted' | 'private';

  @IsOptional()
  @IsIn(['open', 'request', 'invite'])
  joinPolicy?: 'open' | 'request' | 'invite';
}

export class UpdateCommunityDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  iconUrl?: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  bannerUrl?: string;

  @IsOptional()
  @IsIn(['public', 'restricted', 'private'])
  visibility?: 'public' | 'restricted' | 'private';

  @IsOptional()
  @IsIn(['open', 'request', 'invite', 'closed'])
  joinPolicy?: 'open' | 'request' | 'invite' | 'closed';

  @IsOptional()
  @IsBoolean()
  isDiscoverable?: boolean;
}

export class SetMemberRoleDto {
  @IsIn(MEMBERSHIP_ROLES)
  role!: MembershipRole;
}

export class ReviewMembershipDto {
  @IsIn(['approve', 'reject'])
  action!: 'approve' | 'reject';
}

export class UpdateChannelDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  topic?: string;
}

export class CreateChannelDto {
  @IsString()
  @MaxLength(80)
  name!: string;

  @IsIn(CHANNEL_TYPES)
  type!: ChannelType;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9_-]{1,64}$/)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  topic?: string;
}
