import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9_]{1,32}$/, {
    message: 'username must be 1-32 chars of letters, numbers or underscore',
  })
  username!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  displayName?: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

export class RefreshDto {
  // Browser clients send the refresh token via the httpOnly `social_refresh`
  // cookie (see refresh-cookie.ts) and omit this field entirely; it remains
  // available as a fallback for non-browser API consumers (scripts, future
  // mobile clients) that can't rely on cookies.
  @IsOptional()
  @IsString()
  @MinLength(16)
  refreshToken?: string;
}
