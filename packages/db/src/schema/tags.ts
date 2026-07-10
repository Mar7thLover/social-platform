import { index, integer, pgTable, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { posts } from './content';
import { createdAt, pk } from './_helpers';

/** Canonical hashtag (lowercased name). */
export const tags = pgTable(
  'tags',
  {
    id: pk(),
    name: varchar({ length: 64 }).notNull(),
    postCount: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('tags_name_uniq').on(t.name)],
);

/** Many-to-many: posts ↔ tags. */
export const postTags = pgTable(
  'post_tags',
  {
    id: pk(),
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    tagId: uuid()
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('post_tags_uniq').on(t.postId, t.tagId),
    index('post_tags_tag_idx').on(t.tagId),
    index('post_tags_post_idx').on(t.postId),
  ],
);
