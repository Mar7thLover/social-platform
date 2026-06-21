import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { channels } from './communities';
import { createdAt, pk } from './_helpers';

/**
 * Real-time chat messages in a `chat`-type channel. Kept separate from `posts`
 * so high-volume, ephemeral chatter never touches the federated timeline model.
 */
export const chatMessages = pgTable(
  'chat_messages',
  {
    id: pk(),
    channelId: uuid()
      .notNull()
      .references(() => channels.id, { onDelete: 'cascade' }),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    content: text().notNull(),
    editedAt: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index('chat_messages_channel_created_idx').on(t.channelId, t.createdAt)],
);
