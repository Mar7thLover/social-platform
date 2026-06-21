import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';
import { accounts } from './accounts';
import { actors } from './actors';
import { channels, communities } from './communities';
import { contentFormatEnum, mediaTypeEnum, postTypeEnum, visibilityEnum } from './enums';
import { createdAt, pk, updatedAt } from './_helpers';

/**
 * The content unit: short notes and long-form Markdown articles. Source +
 * rendered HTML are both persisted. Threading, reposts (announce) and quotes
 * are self-referential. `uri` is the canonical AP object id.
 */
export const posts = pgTable(
  'posts',
  {
    id: pk(),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    type: postTypeEnum().notNull().default('note'),

    uri: text().notNull(),
    url: text(),

    contentSource: text(), // raw markdown/plain
    contentHtml: text(), // sanitized rendered html
    contentFormat: contentFormatEnum().notNull().default('markdown'),
    title: text(), // articles
    summary: text(), // content-warning / article excerpt
    sensitive: boolean().notNull().default(false),
    visibility: visibilityEnum().notNull().default('public'),
    language: varchar({ length: 8 }),

    // Optional placement inside a community/channel.
    communityId: uuid().references(() => communities.id, { onDelete: 'set null' }),
    channelId: uuid().references(() => channels.id, { onDelete: 'set null' }),

    // Threading & relationships (self-referential).
    inReplyToId: uuid().references((): AnyPgColumn => posts.id, { onDelete: 'set null' }),
    inReplyToUri: text(), // remote reply target
    rootId: uuid().references((): AnyPgColumn => posts.id, { onDelete: 'set null' }),
    repostOfId: uuid().references((): AnyPgColumn => posts.id, { onDelete: 'cascade' }),
    quoteOfId: uuid().references((): AnyPgColumn => posts.id, { onDelete: 'set null' }),

    // Denormalized counters.
    replyCount: integer().notNull().default(0),
    reactionCount: integer().notNull().default(0),
    repostCount: integer().notNull().default(0),

    pinnedAt: timestamp({ withTimezone: true }), // pinned to author's profile
    editedAt: timestamp({ withTimezone: true }),
    deletedAt: timestamp({ withTimezone: true }), // soft delete
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex('posts_uri_uniq').on(t.uri),
    index('posts_actor_created_idx').on(t.actorId, t.createdAt),
    index('posts_channel_created_idx').on(t.channelId, t.createdAt),
    index('posts_community_created_idx').on(t.communityId, t.createdAt),
    index('posts_reply_idx').on(t.inReplyToId),
    index('posts_public_created_idx').on(t.visibility, t.createdAt),
  ],
);

/** Uploaded or remote media attached to a post (image/video/audio/file). */
export const mediaAttachments = pgTable(
  'media_attachments',
  {
    id: pk(),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    postId: uuid().references(() => posts.id, { onDelete: 'cascade' }), // null while drafting
    type: mediaTypeEnum().notNull(),
    storageKey: text(), // object-storage key (S3/MinIO)
    url: text().notNull(),
    previewUrl: text(), // thumbnail
    remoteUrl: text(), // for remote/federated media
    mimeType: text().notNull(),
    width: integer(),
    height: integer(),
    durationSec: integer(), // audio/video
    sizeBytes: bigint({ mode: 'number' }),
    blurhash: text(),
    altText: text(),
    meta: jsonb().notNull().default({}), // variants, hls playlist, exif-stripped flags...
    createdAt: createdAt(),
  },
  (t) => [index('media_post_idx').on(t.postId), index('media_actor_idx').on(t.actorId)],
);

/** Emoji reactions (Misskey-style, richer than a single like). */
export const reactions = pgTable(
  'reactions',
  {
    id: pk(),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    emoji: text().notNull().default('👍'), // unicode or :shortcode:
    uri: text(), // AP Like activity id
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('reactions_uniq').on(t.actorId, t.postId, t.emoji),
    index('reactions_post_idx').on(t.postId),
  ],
);

/** Private bookmarks owned by a local account. */
export const bookmarks = pgTable(
  'bookmarks',
  {
    id: pk(),
    accountId: uuid()
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    postId: uuid()
      .notNull()
      .references(() => posts.id, { onDelete: 'cascade' }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('bookmarks_uniq').on(t.accountId, t.postId)],
);
