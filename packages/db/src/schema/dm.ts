import { index, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { createdAt, pk } from './_helpers';

/**
 * A 1:1 direct-message thread between two actors. `pairKey` is the two actor ids
 * sorted and joined, giving a single canonical row per pair (cheap dedup).
 * Group DMs would be a separate model later.
 */
export const dmThreads = pgTable(
  'dm_threads',
  {
    id: pk(),
    pairKey: text().notNull(),
    actorAId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    actorBId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    lastMessageAt: timestamp({ withTimezone: true }),
    // Per-participant read watermark: messages after this instant count as unread.
    aLastReadAt: timestamp({ withTimezone: true }),
    bLastReadAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('dm_threads_pair_uniq').on(t.pairKey)],
);

export const dmMessages = pgTable(
  'dm_messages',
  {
    id: pk(),
    threadId: uuid()
      .notNull()
      .references(() => dmThreads.id, { onDelete: 'cascade' }),
    senderActorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    content: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('dm_messages_thread_created_idx').on(t.threadId, t.createdAt)],
);
