import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray, isNotNull, isNull, or, schema, sql, type SQL } from '@social/db';
import { beforeCursor, encodeCursor } from '../common/cursor';
import { hydrateBookmarks } from '../common/bookmarks';
import { tagsForPosts } from '../common/post-tags';
import { reactionGroupsForPosts } from '../common/reactions';
import { hydrateReposts } from '../common/reposts';
import { serializePost } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';
import { MediaService } from '../media/media.service';

export interface PageOpts {
  limit?: number | string;
  before?: string;
}

// Visibilities that may appear in aggregated feeds (everything except direct).
const FEED_VISIBILITIES = ['public', 'unlisted', 'followers', 'community', 'channel'] as const;

@Injectable()
export class TimelineService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly media: MediaService,
  ) {}

  async home(viewerActorId: string, opts: PageOpts, viewerAccountId?: string) {
    const followees = await this.db
      .select({ id: schema.follows.followeeId })
      .from(schema.follows)
      .where(
        and(eq(schema.follows.followerId, viewerActorId), eq(schema.follows.state, 'accepted')),
      );
    const joined = await this.db
      .select({ id: schema.memberships.communityId })
      .from(schema.memberships)
      .where(
        and(eq(schema.memberships.actorId, viewerActorId), eq(schema.memberships.status, 'active')),
      );

    const authorIds = [...followees.map((f) => f.id), viewerActorId];
    const orParts: SQL[] = [inArray(schema.posts.actorId, authorIds)];
    if (joined.length > 0) {
      orParts.push(
        inArray(
          schema.posts.communityId,
          joined.map((j) => j.id),
        ),
      );
    }
    const scope = orParts.length > 1 ? or(...orParts)! : orParts[0]!;

    return this.runList(
      [
        isNull(schema.posts.deletedAt),
        isNull(schema.posts.inReplyToId),
        inArray(schema.posts.visibility, [...FEED_VISIBILITIES]),
        scope,
      ],
      viewerActorId,
      opts,
      viewerAccountId,
    );
  }

  async bookmarks(viewerAccountId: string, viewerActorId: string, opts: PageOpts) {
    const limit = this.clampLimit(opts.limit);
    const conditions = [
      eq(schema.bookmarks.accountId, viewerAccountId),
      isNull(schema.posts.deletedAt),
    ];
    const cursorCond = beforeCursor(schema.bookmarks.createdAt, schema.bookmarks.id, opts.before);
    if (cursorCond) conditions.push(cursorCond);

    const rows = await this.db
      .select({
        bookmark: schema.bookmarks,
        post: schema.posts,
        author: schema.actors,
        community: schema.communities,
        channel: schema.channels,
      })
      .from(schema.bookmarks)
      .innerJoin(schema.posts, eq(schema.posts.id, schema.bookmarks.postId))
      .innerJoin(schema.actors, eq(schema.actors.id, schema.posts.actorId))
      .leftJoin(schema.communities, eq(schema.communities.id, schema.posts.communityId))
      .leftJoin(schema.channels, eq(schema.channels.id, schema.posts.channelId))
      .where(and(...conditions))
      .orderBy(desc(schema.bookmarks.createdAt), desc(schema.bookmarks.id))
      .limit(limit);

    const postIds = rows.map((r) => r.post.id);
    const reactions = await reactionGroupsForPosts(this.db, postIds, viewerActorId);
    const media = await this.media.forPosts(postIds);
    const tags = await tagsForPosts(this.db, postIds);
    const items = rows.map((r) =>
      serializePost(r.post, r.author, {
        community: r.community,
        channel: r.channel,
        reactions: reactions.get(r.post.id),
        media: media.get(r.post.id),
        bookmarked: true,
        tags: tags.get(r.post.id),
      }),
    );
    await hydrateReposts(this.db, this.media, items, viewerActorId);
    const last = rows.at(-1);
    const nextCursor =
      items.length === limit && last
        ? encodeCursor(last.bookmark.createdAt, last.bookmark.id)
        : null;
    return { items, nextCursor };
  }

  async publicTimeline(
    viewerActorId: string | undefined,
    opts: PageOpts,
    viewerAccountId?: string,
  ) {
    return this.runList(
      [
        isNull(schema.posts.deletedAt),
        isNull(schema.posts.inReplyToId),
        eq(schema.posts.visibility, 'public'),
        eq(schema.actors.isLocal, true),
      ],
      viewerActorId,
      opts,
      viewerAccountId,
    );
  }

  async community(
    slug: string,
    viewerActorId: string | undefined,
    opts: PageOpts,
    viewerAccountId?: string,
  ) {
    const [community] = await this.db
      .select({ id: schema.communities.id })
      .from(schema.communities)
      .where(eq(schema.communities.slug, slug.toLowerCase()))
      .limit(1);
    if (!community) throw new NotFoundException('community not found');

    return this.runList(
      [
        isNull(schema.posts.deletedAt),
        isNull(schema.posts.inReplyToId),
        eq(schema.posts.communityId, community.id),
        inArray(schema.posts.visibility, [...FEED_VISIBILITIES]),
      ],
      viewerActorId,
      opts,
      viewerAccountId,
    );
  }

  async userTimeline(
    actorId: string,
    viewerActorId: string | undefined,
    opts: PageOpts,
    filters: { mediaOnly?: boolean; pinnedOnly?: boolean } = {},
    viewerAccountId?: string,
  ) {
    const conditions: SQL[] = [
      isNull(schema.posts.deletedAt),
      isNull(schema.posts.inReplyToId),
      eq(schema.posts.actorId, actorId),
      inArray(schema.posts.visibility, [...FEED_VISIBILITIES]),
    ];
    if (filters.pinnedOnly) {
      conditions.push(isNotNull(schema.posts.pinnedAt));
    } else if (!filters.mediaOnly) {
      // Normal posts tab hides pinned posts — they show in their own section.
      conditions.push(isNull(schema.posts.pinnedAt));
    }
    if (filters.mediaOnly) {
      conditions.push(
        sql`EXISTS (SELECT 1 FROM media_attachments ma WHERE ma.post_id = ${schema.posts.id})`,
      );
    }
    return this.runList(conditions, viewerActorId, opts, viewerAccountId);
  }

  async channel(
    channelId: string,
    viewerActorId: string | undefined,
    opts: PageOpts,
    viewerAccountId?: string,
  ) {
    return this.runList(
      [
        isNull(schema.posts.deletedAt),
        isNull(schema.posts.inReplyToId),
        eq(schema.posts.channelId, channelId),
      ],
      viewerActorId,
      opts,
      viewerAccountId,
    );
  }

  // --- internals ---

  private clampLimit(limit?: number | string): number {
    const n = Number(limit ?? 20);
    if (Number.isNaN(n)) return 20;
    return Math.min(Math.max(Math.trunc(n), 1), 50);
  }

  private async runList(
    conditions: SQL[],
    viewerActorId: string | undefined,
    opts: PageOpts,
    viewerAccountId?: string,
  ) {
    const limit = this.clampLimit(opts.limit);
    const all = [...conditions];
    const cursorCond = beforeCursor(schema.posts.createdAt, schema.posts.id, opts.before);
    if (cursorCond) all.push(cursorCond);

    const rows = await this.db
      .select({
        post: schema.posts,
        author: schema.actors,
        community: schema.communities,
        channel: schema.channels,
      })
      .from(schema.posts)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.posts.actorId))
      .leftJoin(schema.communities, eq(schema.communities.id, schema.posts.communityId))
      .leftJoin(schema.channels, eq(schema.channels.id, schema.posts.channelId))
      .where(and(...all))
      .orderBy(desc(schema.posts.createdAt), desc(schema.posts.id))
      .limit(limit);

    const postIds = rows.map((r) => r.post.id);
    const reactions = await reactionGroupsForPosts(this.db, postIds, viewerActorId);
    const media = await this.media.forPosts(postIds);
    const tags = await tagsForPosts(this.db, postIds);
    const items = rows.map((r) =>
      serializePost(r.post, r.author, {
        community: r.community,
        channel: r.channel,
        reactions: reactions.get(r.post.id),
        media: media.get(r.post.id),
        tags: tags.get(r.post.id),
      }),
    );
    await hydrateReposts(this.db, this.media, items, viewerActorId);
    await hydrateBookmarks(this.db, items, viewerAccountId);
    const last = rows.at(-1);
    const nextCursor =
      items.length === limit && last ? encodeCursor(last.post.createdAt, last.post.id) : null;
    return { items, nextCursor };
  }
}
