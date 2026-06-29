import { createHash, randomBytes } from 'node:crypto';
import { ConflictException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { and, eq, schema } from '@social/db';
import { formatHandle } from '@social/types';
import bcrypt from 'bcryptjs';
import { v7 as uuidv7 } from 'uuid';
import { DB, type DbClient } from '../db/db.module';
import { generateActorKeyPair } from '../crypto/keys';
import { actorUris } from '../federation/uris';
import type { LoginDto, RefreshDto, RegisterDto } from './dto';

type Account = typeof schema.accounts.$inferSelect;
type Actor = typeof schema.actors.$inferSelect;

@Injectable()
export class AuthService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async register(dto: RegisterDto) {
    const domain = this.config.getOrThrow<string>('INSTANCE_DOMAIN');
    const username = dto.username.toLowerCase();
    const email = dto.email.toLowerCase();

    const existingActor = await this.db
      .select({ id: schema.actors.id })
      .from(schema.actors)
      .where(and(eq(schema.actors.username, username), eq(schema.actors.host, domain)))
      .limit(1);
    if (existingActor.length > 0) throw new ConflictException('username already taken');

    const existingEmail = await this.db
      .select({ id: schema.accounts.id })
      .from(schema.accounts)
      .where(eq(schema.accounts.email, email))
      .limit(1);
    if (existingEmail.length > 0) throw new ConflictException('email already registered');

    const keys = generateActorKeyPair();
    const uris = actorUris(domain, username);
    const actorId = uuidv7();

    const [actor] = await this.db
      .insert(schema.actors)
      .values({
        id: actorId,
        type: 'person',
        username,
        host: domain,
        isLocal: true,
        uri: uris.uri,
        url: uris.url,
        inboxUrl: uris.inboxUrl,
        outboxUrl: uris.outboxUrl,
        sharedInboxUrl: uris.sharedInboxUrl,
        followersUrl: uris.followersUrl,
        followingUrl: uris.followingUrl,
        publicKeyPem: keys.publicKeyPem,
        privateKeyPem: keys.privateKeyPem,
        displayName: dto.displayName ?? dto.username,
      })
      .returning();

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const [account] = await this.db
      .insert(schema.accounts)
      .values({ id: uuidv7(), actorId, email, passwordHash })
      .returning();

    return this.issueSession(account!, actor!);
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase();
    const [account] = await this.db
      .select()
      .from(schema.accounts)
      .where(eq(schema.accounts.email, email))
      .limit(1);

    if (!account?.passwordHash || !(await bcrypt.compare(dto.password, account.passwordHash))) {
      throw new UnauthorizedException('invalid credentials');
    }

    const [actor] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, account.actorId))
      .limit(1);

    return this.issueSession(account, actor!);
  }

  async refresh(dto: RefreshDto) {
    const tokenHash = createHash('sha256').update(dto.refreshToken).digest('hex');
    const [session] = await this.db
      .select()
      .from(schema.sessions)
      .where(eq(schema.sessions.tokenHash, tokenHash))
      .limit(1);
    if (!session || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('invalid or expired refresh token');
    }

    const [account] = await this.db
      .select()
      .from(schema.accounts)
      .where(eq(schema.accounts.id, session.accountId))
      .limit(1);
    if (!account) throw new UnauthorizedException();

    const [actor] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, account.actorId))
      .limit(1);
    if (!actor) throw new UnauthorizedException();

    // Rotate refresh token — one-time use.
    await this.db.delete(schema.sessions).where(eq(schema.sessions.id, session.id));
    return this.issueSession(account, actor);
  }

  async logout(refreshToken: string) {
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    await this.db.delete(schema.sessions).where(eq(schema.sessions.tokenHash, tokenHash));
    return { ok: true };
  }

  async me(accountId: string) {
    const [account] = await this.db
      .select()
      .from(schema.accounts)
      .where(eq(schema.accounts.id, accountId))
      .limit(1);
    if (!account) throw new UnauthorizedException();

    const [actor] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, account.actorId))
      .limit(1);

    return this.publicProfile(account, actor!);
  }

  private async issueSession(account: Account, actor: Actor) {
    const accessToken = await this.jwt.signAsync(
      { sub: account.id, actorId: actor.id, role: account.role },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: Number(this.config.get('ACCESS_TOKEN_TTL') ?? 900),
      },
    );

    const refreshToken = randomBytes(48).toString('base64url');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const ttlSeconds = Number(this.config.get('REFRESH_TOKEN_TTL') ?? 2_592_000);

    await this.db.insert(schema.sessions).values({
      id: uuidv7(),
      accountId: account.id,
      tokenHash,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000),
    });

    return { accessToken, refreshToken, account: this.publicProfile(account, actor) };
  }

  private publicProfile(account: Account, actor: Actor) {
    return {
      id: account.id,
      email: account.email,
      role: account.role,
      actor: {
        id: actor.id,
        type: actor.type,
        username: actor.username,
        host: actor.host,
        handle: formatHandle(actor.username, actor.host),
        uri: actor.uri,
        url: actor.url,
        displayName: actor.displayName,
        summary: actor.summary,
        avatarUrl: actor.avatarUrl,
        headerUrl: actor.headerUrl,
        manuallyApprovesFollowers: actor.manuallyApprovesFollowers,
      },
    };
  }
}
