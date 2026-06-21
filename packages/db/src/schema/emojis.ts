import { pgTable, text, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { createdAt, pk } from './_helpers';

/** Instance-wide custom emoji, usable as `:shortcode:` reactions (and later inline). */
export const customEmojis = pgTable(
  'custom_emojis',
  {
    id: pk(),
    shortcode: varchar({ length: 64 }).notNull(),
    url: text().notNull(),
    category: text(),
    createdByActorId: uuid().references(() => actors.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('custom_emojis_shortcode_uniq').on(t.shortcode)],
);
