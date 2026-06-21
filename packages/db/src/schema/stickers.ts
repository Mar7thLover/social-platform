import { pgTable, text, uuid, varchar } from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { createdAt, pk } from './_helpers';

/** Instance-wide stickers — larger standalone images sent in chat / DMs. */
export const stickers = pgTable('stickers', {
  id: pk(),
  name: varchar({ length: 64 }).notNull(),
  url: text().notNull(),
  createdByActorId: uuid().references(() => actors.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});
