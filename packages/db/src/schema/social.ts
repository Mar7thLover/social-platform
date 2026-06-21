import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { communities } from './communities';
import { followStateEnum, membershipRoleEnum, membershipStatusEnum } from './enums';
import { createdAt, pk } from './_helpers';

/**
 * Directed follow edge between two actors (person→person, person→community).
 * `uri` holds the AP Follow activity id once federation is enabled. `state`
 * supports locked accounts and remote pending follows.
 */
export const follows = pgTable(
  'follows',
  {
    id: pk(),
    followerId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    followeeId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    state: followStateEnum().notNull().default('accepted'),
    uri: text(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('follows_edge_uniq').on(t.followerId, t.followeeId),
    index('follows_followee_idx').on(t.followeeId),
  ],
);

/** Membership of a person actor in a community, with a coarse role + status. */
export const memberships = pgTable(
  'memberships',
  {
    id: pk(),
    communityId: uuid()
      .notNull()
      .references(() => communities.id, { onDelete: 'cascade' }),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    role: membershipRoleEnum().notNull().default('member'),
    status: membershipStatusEnum().notNull().default('active'),
    joinedAt: timestamp({ withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('memberships_uniq').on(t.communityId, t.actorId),
    index('memberships_community_idx').on(t.communityId),
    index('memberships_actor_idx').on(t.actorId),
  ],
);
