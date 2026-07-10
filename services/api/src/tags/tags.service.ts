import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, ilike, isNull, schema, sql } from '@social/db';
import { beforeCursor, encodeCursor } from '../common/cursor';
import { hydrateBookmarks } from '../common/bookmarks';
import { tagsForPosts } from '../common/post-tags';
import { reactionGroupsForPosts } from '../common/reactions';
import { hydrateReposts } from '../common/reposts';
import { serializePost } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';
import { MediaService } from '../media/media.service';
import type { PageOpts } from '../timeline/timeline.service';

@Injectable()
export class TagsService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly media: MediaService,
  ) {}

  async getByName(name: string) {
    const normalized = name.trim().toLowerCase();
    const [tag] = await this.db
      .select()
      .from(schema.tags)
      .where(eq(schema.tags.name, normalized))
      .limit(1);
    if (!tag) throw new NotFoundException('tag not found');
    return { name: tag.name, postCount: tag.postCount };
  }

  async trending(limit = 10) {
    const n = Math.min(Math.max(Math.trunc(Number(limit) || 10), 1), 50);
    const rows = await this.db
      .select({
        name: schema.tags.name,
        postCount: schema.tags.postCount,
      })
      .from(schema.tags)
      .where(sql`${schema.tags.postCount} > 0`)
      .orderBy(desc(schema.tags.postCount), desc(schema.tags.createdAt))
      .limit(n);
    return rows;
  }

  async search(q: string, limit = 8) {
    const query = q.trim().replace(/^#/, '').toLowerCase();
    if (!query) return [];
    const n = Math.min(Math.max(Math.trunc(Number(limit) || 8), 1), 30);
    return this.db
      .select({
        name: schema.tags.name,
        postCount: schema.tags.postCount,
      })
      .from(schema.tags)
      .where(and(ilike(schema.tags.name, `${query}%`), sql`${schema.tags.postCount} > 0`))
      .orderBy(desc(schema.tags.postCount))
      .limit(n);
  }

  async timeline(
    name: string,
    viewerActorId: string | undefined,
    opts: PageOpts,
    viewerAccountId?: string,
  ) {
    const normalized = name.trim().toLowerCase();
    const [tag] = await this.db
      .select({ id: schema.tags.id, name: schema.tags.name, postCount: schema.tags.postCount })
      .from(schema.tags)
      .where(eq(schema.tags.name, normalized))
      .limit(1);
    if (!tag) throw new NotFoundException('tag not found');

    const limit = Math.min(Math.max(Math.trunc(Number(opts.limit ?? 20) || 20), 1), 50);
    const conditions = [
      eq(schema.postTags.tagId, tag.id),
      isNull(schema.posts.deletedAt),
      isNull(schema.posts.inReplyToId),
      eq(schema.posts.visibility, 'public'),
    ];
    const cursorCond = beforeCursor(schema.posts.createdAt, schema.posts.id, opts.before);
    if (cursorCond) conditions.push(cursorCond);

    const rows = await this.db
      .select({
        post: schema.posts,
        author: schema.actors,
        community: schema.communities,
        channel: schema.channels,
      })
      .from(schema.postTags)
      .innerJoin(schema.posts, eq(schema.posts.id, schema.postTags.postId))
      .innerJoin(schema.actors, eq(schema.actors.id, schema.posts.actorId))
      .leftJoin(schema.communities, eq(schema.communities.id, schema.posts.communityId))
      .leftJoin(schema.channels, eq(schema.channels.id, schema.posts.channelId))
      .where(and(...conditions))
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
    return { tag: { name: tag.name, postCount: tag.postCount }, items, nextCursor };
  }
}
