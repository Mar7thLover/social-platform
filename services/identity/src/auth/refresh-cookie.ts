import type { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';

/**
 * Name of the httpOnly cookie carrying the refresh token. Scoped to
 * `/api/auth` (see `cookieOptions`) so it's only ever sent back on the
 * auth endpoints that need it, not on every request to this service.
 */
export const REFRESH_COOKIE_NAME = 'social_refresh';

/**
 * The refresh token used to live in browser localStorage alongside the
 * access token — readable (and stealable) by any injected script. It now
 * lives only in this httpOnly cookie, which JS can never read; the access
 * token stays in memory on the client (see apps/web/src/lib/api.ts) and is
 * never persisted, which bounds an XSS leak to a single short-lived (15m)
 * token instead of a 30-day one.
 *
 * `sameSite`/`secure` are configurable because they depend on the
 * deployment topology:
 * - same registrable domain (e.g. `app.example.com` + `api.example.com`,
 *   or local dev on different `localhost` ports) → `lax` + `secure` only
 *   in production works fine, since SameSite "site" matching ignores port
 *   and subdomains share the registrable domain.
 * - fully separate domains for web vs. identity → needs `none` (which in
 *   turn requires `secure: true`, i.e. HTTPS).
 */
export function refreshCookieOptions(config: ConfigService, maxAgeSeconds: number): CookieOptions {
  const sameSite = (config.get<string>('REFRESH_COOKIE_SAMESITE') ?? 'lax') as
    | 'lax'
    | 'strict'
    | 'none';
  const secureDefault = config.get<string>('NODE_ENV') === 'production' || sameSite === 'none';
  const secure = config.get<string>('REFRESH_COOKIE_SECURE')
    ? config.get<string>('REFRESH_COOKIE_SECURE') === 'true'
    : secureDefault;

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/auth',
    maxAge: maxAgeSeconds * 1000,
  };
}

export function setRefreshCookie(
  res: Response,
  config: ConfigService,
  token: string,
  maxAgeSeconds: number,
): void {
  res.cookie(REFRESH_COOKIE_NAME, token, refreshCookieOptions(config, maxAgeSeconds));
}

export function clearRefreshCookie(res: Response, config: ConfigService): void {
  const { maxAge, ...options } = refreshCookieOptions(config, 0);
  void maxAge;
  res.clearCookie(REFRESH_COOKIE_NAME, options);
}
