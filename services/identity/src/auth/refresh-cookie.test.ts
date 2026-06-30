import { describe, expect, it, vi } from 'vitest';
import {
  REFRESH_COOKIE_NAME,
  clearRefreshCookie,
  refreshCookieOptions,
  setRefreshCookie,
} from './refresh-cookie';

function fakeConfig(values: Record<string, string | undefined>) {
  return { get: (key: string) => values[key] } as never;
}

describe('refreshCookieOptions', () => {
  it('defaults to httpOnly + lax + insecure (non-production) with the right path/maxAge', () => {
    const opts = refreshCookieOptions(fakeConfig({}), 2_592_000);
    expect(opts).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/api/auth',
      maxAge: 2_592_000_000,
    });
  });

  it('defaults secure=true in production', () => {
    const opts = refreshCookieOptions(fakeConfig({ NODE_ENV: 'production' }), 60);
    expect(opts.secure).toBe(true);
  });

  it('forces secure=true when sameSite is "none", regardless of NODE_ENV', () => {
    const opts = refreshCookieOptions(
      fakeConfig({ NODE_ENV: 'development', REFRESH_COOKIE_SAMESITE: 'none' }),
      60,
    );
    expect(opts.sameSite).toBe('none');
    expect(opts.secure).toBe(true);
  });

  it('respects an explicit REFRESH_COOKIE_SECURE override', () => {
    const insecureInProd = refreshCookieOptions(
      fakeConfig({ NODE_ENV: 'production', REFRESH_COOKIE_SECURE: 'false' }),
      60,
    );
    expect(insecureInProd.secure).toBe(false);

    const secureInDev = refreshCookieOptions(
      fakeConfig({ NODE_ENV: 'development', REFRESH_COOKIE_SECURE: 'true' }),
      60,
    );
    expect(secureInDev.secure).toBe(true);
  });
});

describe('setRefreshCookie / clearRefreshCookie', () => {
  it('sets the cookie with the configured name, value and options', () => {
    const res = { cookie: vi.fn(), clearCookie: vi.fn() } as never as {
      cookie: ReturnType<typeof vi.fn>;
      clearCookie: ReturnType<typeof vi.fn>;
    };
    setRefreshCookie(res as never, fakeConfig({}), 'token-value', 3600);
    expect(res.cookie).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      'token-value',
      expect.objectContaining({ httpOnly: true, maxAge: 3_600_000 }),
    );
  });

  it('clears the cookie with matching attributes (no maxAge)', () => {
    const res = { cookie: vi.fn(), clearCookie: vi.fn() } as never as {
      cookie: ReturnType<typeof vi.fn>;
      clearCookie: ReturnType<typeof vi.fn>;
    };
    clearRefreshCookie(res as never, fakeConfig({}));
    expect(res.clearCookie).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      expect.objectContaining({ httpOnly: true, path: '/api/auth' }),
    );
    const [, options] = res.clearCookie.mock.calls[0] as [string, Record<string, unknown>];
    expect(options.maxAge).toBeUndefined();
  });
});
