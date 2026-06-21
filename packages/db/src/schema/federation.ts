import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { activityTypeEnum } from './enums';
import { createdAt, pk, updatedAt } from './_helpers';

/**
 * Explicit activity log — the source of truth for an actor's outbox and the
 * basis for federation delivery (Phase 4). Every state change writes a row here
 * even in single-instance mode so history never has to be re-derived.
 */
export const activities = pgTable(
  'activities',
  {
    id: pk(),
    type: activityTypeEnum().notNull(),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    uri: text().notNull(), // AP activity id

    // Polymorphic object reference (local id + type, and/or a remote uri).
    objectType: text(), // 'Note' | 'Article' | 'Follow' | 'Like' | ...
    objectId: uuid(), // local object pk, when applicable
    objectUri: text(), // remote object uri, when applicable
    targetUri: text(), // e.g. follow target / collection

    payload: jsonb(), // full AS2 document when federating
    published: boolean().notNull().default(false), // delivered to outbox/inboxes
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('activities_uri_uniq').on(t.uri),
    index('activities_actor_created_idx').on(t.actorId, t.createdAt),
    index('activities_type_idx').on(t.type),
  ],
);

/** Known remote instances — populated at Phase 4 for delivery + allow/deny lists. */
export const instances = pgTable(
  'instances',
  {
    id: pk(),
    domain: text().notNull(),
    software: text(),
    version: text(),
    sharedInboxUrl: text(),
    blockedAt: timestamp({ withTimezone: true }),
    suspendedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex('instances_domain_uniq').on(t.domain)],
);
