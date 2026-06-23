import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { communities } from './communities';
import { createdAt, pk, updatedAt } from './_helpers';

/**
 * A custom role ("身份组") inside a community — Discord-style. Carries a set of
 * permission keys (see @social/types COMMUNITY_PERMISSIONS), a display color, and
 * a `position` for hierarchy (higher = more authority). Every community has one
 * `isDefault` role (the implicit "@everyone" baseline applied to all members).
 */
export const roles = pgTable(
  'roles',
  {
    id: pk(),
    communityId: uuid()
      .notNull()
      .references(() => communities.id, { onDelete: 'cascade' }),
    name: varchar({ length: 64 }).notNull(),
    color: varchar({ length: 9 }), // hex like #RRGGBB or #RRGGBBAA; null = inherit
    position: integer().notNull().default(0),
    permissions: text().array().notNull().default([]),
    isDefault: boolean().notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('roles_community_idx').on(t.communityId),
    // Exactly one default ("@everyone") role per community.
    uniqueIndex('roles_community_default_uniq')
      .on(t.communityId)
      .where(sql`${t.isDefault} = true`),
  ],
);

/** Assignment of a custom role to a member (person actor) within a community. */
export const memberRoles = pgTable(
  'member_roles',
  {
    id: pk(),
    communityId: uuid()
      .notNull()
      .references(() => communities.id, { onDelete: 'cascade' }),
    roleId: uuid()
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('member_roles_uniq').on(t.roleId, t.actorId),
    index('member_roles_actor_idx').on(t.communityId, t.actorId),
  ],
);
