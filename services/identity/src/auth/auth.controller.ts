import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { LoginDto, RefreshDto, RegisterDto } from './dto';
import { CurrentUser, JwtAuthGuard, type JwtPayload } from './jwt-auth.guard';
import { REFRESH_COOKIE_NAME, clearRefreshCookie, setRefreshCookie } from './refresh-cookie';

// Credential-guessing-sensitive endpoints get a much tighter rate limit than
// the app-wide default (see ThrottlerModule.forRoot in app.module.ts).
const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

/**
 * The refresh token is the long-lived (30d) credential, so it never reaches
 * client-side JS: it's set as an httpOnly cookie here and stripped from the
 * JSON body before it goes back to the browser. Only the short-lived (15m)
 * access token is returned in the body, for the client to keep in memory.
 */
function withoutRefreshToken<T extends { refreshToken: string }>(
  result: T,
): Omit<T, 'refreshToken'> {
  const { refreshToken: _refreshToken, ...rest } = result;
  return rest;
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @Throttle(AUTH_THROTTLE)
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.register(dto);
    this.issueCookie(res, result.refreshToken);
    return withoutRefreshToken(result);
  }

  @Post('login')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    const result = await this.auth.login(dto);
    this.issueCookie(res, result.refreshToken);
    return withoutRefreshToken(result);
  }

  @Post('refresh')
  @HttpCode(200)
  @Throttle(AUTH_THROTTLE)
  async refresh(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = this.resolveRefreshToken(req, dto);
    if (!token) throw new UnauthorizedException('missing refresh token');
    const result = await this.auth.refresh(token);
    this.issueCookie(res, result.refreshToken);
    return withoutRefreshToken(result);
  }

  @Post('logout')
  @HttpCode(200)
  async logout(
    @Body() dto: RefreshDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const token = this.resolveRefreshToken(req, dto);
    clearRefreshCookie(res, this.config);
    if (!token) return { ok: true };
    return this.auth.logout(token);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: JwtPayload | undefined) {
    if (!user) throw new UnauthorizedException();
    return this.auth.me(user.sub);
  }

  /** Browser clients rely on the cookie; non-cookie clients fall back to the body field. */
  private resolveRefreshToken(req: Request, dto: RefreshDto): string | undefined {
    const cookies = req.cookies as Record<string, string> | undefined;
    return cookies?.[REFRESH_COOKIE_NAME] ?? dto.refreshToken;
  }

  private issueCookie(res: Response, refreshToken: string): void {
    const ttlSeconds = Number(this.config.get('REFRESH_TOKEN_TTL') ?? 2_592_000);
    setRefreshCookie(res, this.config, refreshToken, ttlSeconds);
  }
}
