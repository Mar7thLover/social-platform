import { and, eq, inArray, isNull, schema } from '@social/db';
import type { DbClient } from '../db/db.module';
import type { MediaService } from '../media/media.service';
import { tagsForPosts } from './post-tags';
import { reactionGroupsForPosts } from './reactions';
import { serializePost } from './serializers';

/** The mutable slice of a serialized post that repost-hydration reads & writes. */
interface RepostNode {
  id: string;
  repostOfId: string | null;
  reposted: boolean;
  repostOf: RepostNode | null;
}

/** Post ids the viewer has reposted, among the given candidate ids. */
export async function repostedPostIds(
  db: DbClient,
  viewerActorId: string,
  postIds: string[],
): Promise<Set<string>> {
  if (postIds.length === 0) return new Set();
  const rows = await db
    .select({ repostOfId: schema.posts.repostOfId })
    .from(schema.posts)
    .where(
      and(
        eq(schema.posts.actorId, viewerActorId),
        isNull(schema.posts.deletedAt),
        inArray(schema.posts.repostOfId, postIds),
      ),
    );
  return new Set(rows.map((r) => r.repostOfId).filter((id): id is string => !!id));
}

/**
 * Fills `repostOf` on serialized posts that are reposts (have `repostOfId`), and
 * sets the `reposted` flag on each displayed "subject" post (the original for a
 * repost, the post itself otherwise). Mutates the items in place.
 */
export async function hydrateReposts(
  db: DbClient,
  media: MediaService,
  serialized: ReturnType<typeof serializePost>[],
  viewerActorId: string | undefined,
): Promise<void> {
  const items = serialized as unknown as RepostNode[];
  const originalIds = [
    ...new Set(items.map((i) => i.repostOfId).filter((id): id is string => !!id)),
  ];

  if (originalIds.length > 0) {
    const rows = await db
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
      .where(and(inArray(schema.posts.id, originalIds), isNull(schema.posts.deletedAt)));

    const reactions = await reactionGroupsForPosts(db, originalIds, viewerActorId);
    const mediaMap = await media.forPosts(originalIds);
    const tags = await tagsForPosts(db, originalIds);
    const byId = new Map<string, RepostNode>();
    for (const r of rows) {
      byId.set(
        r.post.id,
        serializePost(r.post, r.author, {
          community: r.community,
          channel: r.channel,
          reactions: reactions.get(r.post.id),
          media: mediaMap.get(r.post.id),
          tags: tags.get(r.post.id),
        }) as unknown as RepostNode,
      );
    }
    for (const item of items) {
      if (item.repostOfId) item.repostOf = byId.get(item.repostOfId) ?? null;
    }
  }

  if (viewerActorId) {
    // The "subject" of each row is the original (for reposts) or the row itself.
    const subjectIds = [...new Set(items.map((i) => i.repostOfId ?? i.id))];
    const reposted = await repostedPostIds(db, viewerActorId, subjectIds);
    for (const item of items) {
      if (item.repostOf) item.repostOf.reposted = reposted.has(item.repostOf.id);
      else item.reposted = reposted.has(item.id);
    }
  }
}
