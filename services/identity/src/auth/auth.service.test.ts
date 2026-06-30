import { ConflictException, UnauthorizedException } from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { createDbStub } from '../test-utils/drizzle-stub';
import { AuthService } from './auth.service';

const CONFIG_VALUES: Record<string, string | number> = {
  INSTANCE_DOMAIN: 'example.test',
  JWT_ACCESS_SECRET: 'unit-test-secret',
  ACCESS_TOKEN_TTL: 900,
  REFRESH_TOKEN_TTL: 2_592_000,
};

function fakeConfig() {
  return {
    getOrThrow: vi.fn((key: string) => {
      const v = CONFIG_VALUES[key];
      if (v === undefined) throw new Error(`missing config: ${key}`);
      return v;
    }),
    get: vi.fn((key: string) => CONFIG_VALUES[key]),
  };
}

function fakeJwt() {
  return { signAsync: vi.fn().mockResolvedValue('signed.jwt.token') };
}

const ACTOR_ROW = {
  id: 'actor-1',
  type: 'person',
  username: 'alice',
  host: 'example.test',
  uri: 'https://example.test/actors/alice',
  url: 'https://example.test/@alice',
  displayName: 'Alice',
  summary: null,
  avatarUrl: null,
};

const ACCOUNT_ROW = {
  id: 'account-1',
  actorId: 'actor-1',
  email: 'alice@example.com',
  role: 'user',
  passwordHash: bcrypt.hashSync('correct-password', 4),
};

function makeService(db: ReturnType<typeof createDbStub>) {
  return new AuthService(db as never, fakeJwt() as never, fakeConfig() as never);
}

describe('AuthService.register', () => {
  it('rejects when the username is already taken', async () => {
    const db = createDbStub([[{ id: 'existing-actor' }]]);
    const service = makeService(db);

    await expect(
      service.register({ username: 'alice', email: 'new@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects when the email is already registered', async () => {
    const db = createDbStub([
      [], // no existing actor with this username
      [{ id: 'existing-account' }], // email already registered
    ]);
    const service = makeService(db);

    await expect(
      service.register({ username: 'bob', email: 'alice@example.com', password: 'password123' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('creates the actor + account and issues a session on success', async () => {
    const db = createDbStub([
      [], // no existing actor
      [], // no existing email
      [ACTOR_ROW], // insert actors .returning()
      [ACCOUNT_ROW], // insert accounts .returning()
      [], // insert sessions (no .returning())
    ]);
    const service = makeService(db);

    const result = await service.register({
      username: 'alice',
      email: 'alice@example.com',
      password: 'password123',
    });

    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.refreshToken).toBeTypeOf('string');
    expect(result.refreshToken.length).toBeGreaterThan(16);
    expect(result.account.actor.handle).toBe('@alice@example.test');
    // password must never be echoed back to the client
    expect(JSON.stringify(result)).not.toContain('password123');
  });
});

describe('AuthService.login', () => {
  it('rejects unknown emails', async () => {
    const db = createDbStub([[]]);
    const service = makeService(db);

    await expect(
      service.login({ email: 'ghost@example.com', password: 'whatever' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects an incorrect password', async () => {
    const db = createDbStub([[ACCOUNT_ROW]]);
    const service = makeService(db);

    await expect(
      service.login({ email: 'alice@example.com', password: 'wrong-password' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('returns a session for the correct password', async () => {
    const db = createDbStub([
      [ACCOUNT_ROW], // select account by email
      [ACTOR_ROW], // select actor by id
      [], // insert sessions
    ]);
    const service = makeService(db);

    const result = await service.login({
      email: 'alice@example.com',
      password: 'correct-password',
    });
    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.account.email).toBe('alice@example.com');
  });
});

describe('AuthService.refresh', () => {
  it('rejects when the refresh token is unknown', async () => {
    const db = createDbStub([[]]);
    const service = makeService(db);

    await expect(service.refresh({ refreshToken: 'a'.repeat(48) })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rejects an expired refresh token', async () => {
    const db = createDbStub([
      [{ id: 'session-1', accountId: 'account-1', expiresAt: new Date(Date.now() - 1000) }],
    ]);
    const service = makeService(db);

    await expect(service.refresh({ refreshToken: 'a'.repeat(48) })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it('rotates the session and issues a new token pair when valid', async () => {
    const db = createDbStub([
      [{ id: 'session-1', accountId: 'account-1', expiresAt: new Date(Date.now() + 60_000) }],
      [ACCOUNT_ROW],
      [ACTOR_ROW],
      [], // delete old session
      [], // insert new session
    ]);
    const service = makeService(db);

    const result = await service.refresh({ refreshToken: 'a'.repeat(48) });
    expect(result.accessToken).toBe('signed.jwt.token');
    expect(result.refreshToken).toBeTypeOf('string');
  });
});

describe('AuthService.logout', () => {
  it('deletes the session for the given refresh token and reports ok', async () => {
    const db = createDbStub([[]]);
    const service = makeService(db);

    await expect(service.logout('a'.repeat(48))).resolves.toEqual({ ok: true });
  });
});
