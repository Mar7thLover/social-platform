import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core';
import { actorTypeEnum } from './enums';
import { createdAt, pk, updatedAt } from './_helpers';

/**
 * The universal, federation-ready identity primitive. Persons, communities
 * ("Servers") and services are all actors. Local actors store the instance's
 * own domain in `host`; remote actors store their origin host.
 *
 * `username` is stored lowercased by the app layer for case-insensitive
 * uniqueness within a host.
 */
export const actors = pgTable(
  'actors',
  {
    id: pk(),
    type: actorTypeEnum().notNull(),

    username: varchar({ length: 32 }).notNull(),
    host: text().notNull(), // local actors carry the instance domain
    isLocal: boolean().notNull().default(false),

    // ActivityPub addressing — populated for local actors now, used at Phase 4.
    uri: text().notNull(), // canonical AP id
    url: text(), // human-facing profile url
    inboxUrl: text(),
    outboxUrl: text(),
    sharedInboxUrl: text(),
    followersUrl: text(),
    followingUrl: text(),

    // HTTP Signatures keypair — generated at account creation.
    publicKeyPem: text(),
    privateKeyPem: text(), // null for remote actors

    displayName: text(),
    summary: text(), // bio
    avatarUrl: text(),
    headerUrl: text(),
    isBot: boolean().notNull().default(false),
    manuallyApprovesFollowers: boolean().notNull().default(false),

    followersCount: integer().notNull().default(0),
    followingCount: integer().notNull().default(0),
    postsCount: integer().notNull().default(0),

    suspendedAt: timestamp({ withTimezone: true }),
    fetchedAt: timestamp({ withTimezone: true }), // when a remote actor was last refreshed
    lastActiveAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('actors_username_host_uniq').on(t.username, t.host),
    uniqueIndex('actors_uri_uniq').on(t.uri),
    index('actors_host_idx').on(t.host),
    index('actors_local_idx').on(t.isLocal),
  ],
);
