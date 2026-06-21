import { index, jsonb, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { accounts } from './accounts';
import { actors } from './actors';
import { posts } from './content';
import { notificationTypeEnum } from './enums';
import { createdAt, pk } from './_helpers';

/** In-app notifications for a local account. Push/email fan out from these. */
export const notifications = pgTable(
  'notifications',
  {
    id: pk(),
    accountId: uuid()
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    type: notificationTypeEnum().notNull(),
    actorId: uuid().references(() => actors.id, { onDelete: 'set null' }), // who triggered it
    postId: uuid().references(() => posts.id, { onDelete: 'cascade' }),
    data: jsonb().notNull().default({}),
    readAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('notifications_account_created_idx').on(t.accountId, t.createdAt)],
);
