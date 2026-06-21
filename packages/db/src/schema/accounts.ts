import {
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { accountRoleEnum } from './enums';
import { createdAt, pk, updatedAt } from './_helpers';

/**
 * Local user credentials & settings. 1:1 with a `person` actor. Communities are
 * actors too but have no account row (no password). Email is stored lowercased.
 */
export const accounts = pgTable(
  'accounts',
  {
    id: pk(),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    email: text().notNull(),
    emailVerifiedAt: timestamp({ withTimezone: true }),
    passwordHash: text(), // null when only OAuth / passkey is used
    role: accountRoleEnum().notNull().default('user'),
    locale: varchar({ length: 16 }).notNull().default('en'),
    timezone: varchar({ length: 64 }).notNull().default('UTC'),
    settings: jsonb().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('accounts_actor_uniq').on(t.actorId),
    uniqueIndex('accounts_email_uniq').on(t.email),
  ],
);

/** Refresh-session records for device/session management (access tokens stay in Redis). */
export const sessions = pgTable(
  'sessions',
  {
    id: pk(),
    accountId: uuid()
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    tokenHash: text().notNull(), // sha-256 of the refresh token
    userAgent: text(),
    ip: text(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: createdAt(),
    lastUsedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('sessions_account_idx').on(t.accountId),
    uniqueIndex('sessions_token_uniq').on(t.tokenHash),
  ],
);
