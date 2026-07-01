import { IsBoolean, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  displayName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  summary?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @Matches(/^https?:\/\//i, { message: 'avatarUrl must be an HTTP(S) URL' })
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @Matches(/^https?:\/\//i, { message: 'headerUrl must be an HTTP(S) URL' })
  headerUrl?: string;

  @IsOptional()
  @IsBoolean()
  manuallyApprovesFollowers?: boolean;
}
