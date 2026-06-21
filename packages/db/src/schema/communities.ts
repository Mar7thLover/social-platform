import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { actors } from './actors';
import {
  channelTypeEnum,
  communityVisibilityEnum,
  joinPolicyEnum,
} from './enums';
import { createdAt, pk, updatedAt } from './_helpers';

/**
 * A community ("Server"/guild). Backed by a `community` actor so it can later
 * federate as an ActivityPub `Group`. Interest community is the core unit of
 * organization in this product.
 */
export const communities = pgTable(
  'communities',
  {
    id: pk(),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    slug: varchar({ length: 32 }).notNull(),
    name: text().notNull(),
    description: text(),
    ownerActorId: uuid()
      .notNull()
      .references(() => actors.id),
    visibility: communityVisibilityEnum().notNull().default('public'),
    joinPolicy: joinPolicyEnum().notNull().default('open'),
    iconUrl: text(),
    bannerUrl: text(),
    isDiscoverable: boolean().notNull().default(true),
    memberCount: integer().notNull().default(0),
    settings: jsonb().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('communities_actor_uniq').on(t.actorId),
    uniqueIndex('communities_slug_uniq').on(t.slug),
    index('communities_discoverable_idx').on(t.isDiscoverable),
  ],
);

/**
 * A channel within a community. Pluggable `type` selects the experience
 * (feed/chat/blog/media/forum/video) without changing membership/permissions.
 */
export const channels = pgTable(
  'channels',
  {
    id: pk(),
    communityId: uuid()
      .notNull()
      .references(() => communities.id, { onDelete: 'cascade' }),
    type: channelTypeEnum().notNull().default('feed'),
    slug: varchar({ length: 64 }).notNull(),
    name: text().notNull(),
    topic: text(),
    position: integer().notNull().default(0),
    isDefault: boolean().notNull().default(false),
    settings: jsonb().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('channels_community_slug_uniq').on(t.communityId, t.slug),
    index('channels_community_idx').on(t.communityId),
  ],
);
