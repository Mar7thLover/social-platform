import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, desc, eq, isNull, schema, sql } from '@social/db';
import { DOMAIN_EVENTS, type DomainEvent } from '@social/types';
import { v7 as uuidv7 } from 'uuid';
import { BUS, type Publisher } from '../bus/bus.module';
import { accountIdForActor } from '../common/accounts';
import { hydrateBookmarks } from '../common/bookmarks';
import { recordActivity } from '../common/activity-log';
import { parseMentions } from '../common/mentions';
import { renderMarkdown } from '../common/markdown';
import { clearPostHashtags, syncPostHashtags, tagsForPosts } from '../common/post-tags';
import { reactionGroupsForPosts } from '../common/reactions';
import { hydrateReposts } from '../common/reposts';
import { serializePost } from '../common/serializers';
import { postUri } from '../common/uris';
import { CommunitiesService } from '../communities/communities.service';
import { DB, type DbClient } from '../db/db.module';
import { MediaService } from '../media/media.service';
import {
  type CreatedNotification,
  NotificationsService,
} from '../notifications/notifications.service';
import { PermissionsService } from '../permissions/permissions.service';
import { SearchService } from '../search/search.service';
import type { CreatePostDto, ReactDto, UpdatePostDto } from './dto';

const DEFAULT_EMOJI = '👍';

@Injectable()
export class ContentService {
  private readonly logger = new Logger('ContentService');

  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly media: MediaService,
    private readonly communities: CommunitiesService,
    private readonly permissions: PermissionsService,
    private readonly search: SearchService,
    @Inject(BUS) private readonly bus: Publisher,
  ) {}

  private get domain(): string {
    return this.config.getOrThrow<string>('INSTANCE_DOMAIN');
  }

  async createPost(currentActorId: string, dto: CreatePostDto) {
    const domain = this.domain;

    // Resolve placement: channelId wins and implies its community.
    let communityId: string | null = null;
    let channelId: string | null = null;
    if (dto.channelId) {
      const [channel] = await this.db
        .select()
        .from(schema.channels)
        .where(eq(schema.channels.id, dto.channelId))
        .limit(1);
      if (!channel) throw new NotFoundException('channel not found');
      channelId = channel.id;
      communityId = channel.communityId;
    } else if (dto.communitySlug) {
      const [community] = await this.db
        .select()
        .from(schema.communities)
        .where(eq(schema.communities.slug, dto.communitySlug.toLowerCase()))
        .limit(1);
      if (!community) throw new NotFoundException('community not found');
      communityId = community.id;
    }

    // Threading — also load parent community for permission checks.
    let rootId: string | null = null;
    let parentAuthorId: string | null = null;
    let parentCommunityId: string | null = null;
    if (dto.inReplyToId) {
      const [parent] = await this.db
        .select({
          id: schema.posts.id,
          rootId: schema.posts.rootId,
          actorId: schema.posts.actorId,
          communityId: schema.posts.communityId,
        })
        .from(schema.posts)
        .where(eq(schema.posts.id, dto.inReplyToId))
        .limit(1);
      if (!parent) throw new NotFoundException('parent post not found');
      rootId = parent.rootId ?? parent.id;
      parentAuthorId = parent.actorId;
      parentCommunityId = parent.communityId;
    }

    const permissionCommunityId = communityId ?? parentCommunityId;
    if (permissionCommunityId) {
      await this.assertMembership(permissionCommunityId, currentActorId);
      await this.permissions.assert(permissionCommunityId, currentActorId, 'CREATE_POSTS');
    }

    const type = dto.type ?? (dto.title ? 'article' : 'note');
    if (type === 'article' && !dto.title) {
      throw new BadRequestException('articles require a title');
    }

    const id = uuidv7();
    const pendingNotifs: CreatedNotification[] = [];
    const mentionedUsernames = parseMentions(dto.content);
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.posts).values({
        id,
        actorId: currentActorId,
        type,
        uri: postUri(domain, id),
        url: postUri(domain, id),
        contentSource: dto.content,
        contentHtml: renderMarkdown(dto.content),
        contentFormat: 'markdown',
        title: dto.title,
        summary: dto.summary,
        visibility: dto.visibility ?? 'public',
        language: dto.language,
        communityId,
        channelId,
        inReplyToId: dto.inReplyToId ?? null,
        rootId,
      });
      await tx
        .update(schema.actors)
        .set({ postsCount: sql`${schema.actors.postsCount} + 1` })
        .where(eq(schema.actors.id, currentActorId));
      if (dto.inReplyToId) {
        await tx
          .update(schema.posts)
          .set({ replyCount: sql`${schema.posts.replyCount} + 1` })
          .where(eq(schema.posts.id, dto.inReplyToId));
      }
      if (dto.mediaIds?.length) {
        await this.media.attachToPost(tx, currentActorId, dto.mediaIds, id);
      }
      await syncPostHashtags(tx, id, dto.content);
      await recordActivity(tx, domain, {
        type: 'create',
        actorId: currentActorId,
        objectType: type === 'article' ? 'Article' : 'Note',
        objectId: id,
        objectUri: postUri(domain, id),
      });

      const skipMentionActorIds = new Set<string>([currentActorId]);
      if (parentAuthorId) skipMentionActorIds.add(parentAuthorId);

      // Notify the parent author of a reply (skip self-replies).
      if (parentAuthorId && parentAuthorId !== currentActorId) {
        const recipientId = await accountIdForActor(tx, parentAuthorId);
        if (recipientId) {
          pendingNotifs.push(
            await this.notifications.create(tx, {
              accountId: recipientId,
              type: 'reply',
              actorId: currentActorId,
              postId: id,
            }),
          );
        }
      }

      for (const username of mentionedUsernames) {
        const [mentioned] = await tx
          .select({ id: schema.actors.id })
          .from(schema.actors)
          .where(
            and(
              eq(schema.actors.username, username),
              eq(schema.actors.isLocal, true),
              eq(schema.actors.type, 'person'),
            ),
          )
          .limit(1);
        if (!mentioned || skipMentionActorIds.has(mentioned.id)) continue;
        skipMentionActorIds.add(mentioned.id);
        const recipientId = await accountIdForActor(tx, mentioned.id);
        if (recipientId) {
          pendingNotifs.push(
            await this.notifications.create(tx, {
              accountId: recipientId,
              type: 'mention',
              actorId: currentActorId,
              postId: id,
            }),
          );
        }
      }
    });

    for (const n of pendingNotifs) await this.notifications.emitCreated(n);

    const serialized = await this.serialize(id, currentActorId);
    // Top-level posts fan out live to the community room (replies stay out of feeds).
    if (!dto.inReplyToId) {
      await this.publishPostCreated(serialized, communityId, channelId);
    }
    void this.search.indexPost(id);
    void this.search.indexActor(currentActorId);
    return serialized;
  }

  /** Broadcast a newly created post onto the event bus for live timelines. Best-effort. */
  private async publishPostCreated(
    post: unknown,
    communityId: string | null,
    channelId: string | null,
  ): Promise<void> {
    const event: DomainEvent = {
      name: DOMAIN_EVENTS.PostCreated,
      id: uuidv7(),
      occurredAt: new Date().toISOString(),
      payload: { post, communityId, channelId },
    };
    try {
      await this.bus.publish(event);
    } catch (err) {
      this.logger.warn(`publishPostCreated failed (non-fatal): ${(err as Error).message}`);
    }
  }

  async getPost(id: string, viewerActorId?: string) {
    return this.serialize(id, viewerActorId);
  }

  async updatePost(currentActorId: string, id: string, dto: UpdatePostDto) {
    if (dto.content === undefined && dto.title === undefined && dto.summary === undefined) {
      throw new BadRequestException('nothing to update');
    }

    const [post] = await this.db
      .select()
      .from(schema.posts)
      .where(eq(schema.posts.id, id))
      .limit(1);
    if (!post || post.deletedAt) throw new NotFoundException('post not found');
    if (post.actorId !== currentActorId) throw new ForbiddenException('not your post');
    if (post.repostOfId) throw new BadRequestException('cannot edit a repost');

    const content = dto.content !== undefined ? dto.content : (post.contentSource ?? '');
    if (!content.trim()) throw new BadRequestException('content cannot be empty');

    const title =
      dto.title !== undefined ? (dto.title.trim() ? dto.title.trim() : null) : post.title;
    if (post.type === 'article' && !(title ?? '').trim()) {
      throw new BadRequestException('articles require a title');
    }

    const summary =
      dto.summary !== undefined ? (dto.summary.trim() ? dto.summary.trim() : null) : post.summary;
    const now = new Date();

    await this.db.transaction(async (tx) => {
      await tx
        .update(schema.posts)
        .set({
          contentSource: content,
          contentHtml: renderMarkdown(content),
          title,
          summary,
          editedAt: now,
        })
        .where(eq(schema.posts.id, id));
      await syncPostHashtags(tx, id, content);
      await recordActivity(tx, this.domain, {
        type: 'update',
        actorId: currentActorId,
        objectType: post.type === 'article' ? 'Article' : 'Note',
        objectId: id,
        objectUri: post.uri,
      });
    });

    void this.search.indexPost(id);
    return this.serialize(id, currentActorId);
  }

  async listReplies(id: string, viewerActorId?: string) {
    const rows = await this.db
      .select({ post: schema.posts, author: schema.actors })
      .from(schema.posts)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.posts.actorId))
      .where(and(eq(schema.posts.inReplyToId, id), isNull(schema.posts.deletedAt)))
      .orderBy(desc(schema.posts.createdAt))
      .limit(50);

    const postIds = rows.map((r) => r.post.id);
    const reactions = await reactionGroupsForPosts(this.db, postIds, viewerActorId);
    const media = await this.media.forPosts(postIds);
    const tags = await tagsForPosts(this.db, postIds);
    return rows.map((r) =>
      serializePost(r.post, r.author, {
        reactions: reactions.get(r.post.id),
        media: media.get(r.post.id),
        tags: tags.get(r.post.id),
      }),
    );
  }

  async deletePost(currentActorId: string, id: string) {
    const [post] = await this.db
      .select()
      .from(schema.posts)
      .where(eq(schema.posts.id, id))
      .limit(1);
    if (!post || post.deletedAt) throw new NotFoundException('post not found');
    if (post.actorId !== currentActorId) {
      if (!post.communityId) throw new ForbiddenException('not your post');
      const canModerate =
        (await this.communities.isModerator(post.communityId, currentActorId)) ||
        (await this.permissions.can(post.communityId, currentActorId, 'MANAGE_MESSAGES'));
      if (!canModerate) throw new ForbiddenException('not your post');
    }

    await this.db.transaction(async (tx) => {
      await clearPostHashtags(tx, id);
      await tx.update(schema.posts).set({ deletedAt: new Date() }).where(eq(schema.posts.id, id));
      if (post.repostOfId) {
        // Reposts don't count toward postsCount; just unwind the boost counter.
        await tx
          .update(schema.posts)
          .set({ repostCount: sql`GREATEST(${schema.posts.repostCount} - 1, 0)` })
          .where(eq(schema.posts.id, post.repostOfId));
      } else {
        await tx
          .update(schema.actors)
          .set({ postsCount: sql`GREATEST(${schema.actors.postsCount} - 1, 0)` })
          .where(eq(schema.actors.id, post.actorId));
      }
      if (post.inReplyToId) {
        await tx
          .update(schema.posts)
          .set({ replyCount: sql`GREATEST(${schema.posts.replyCount} - 1, 0)` })
          .where(eq(schema.posts.id, post.inReplyToId));
      }
      await recordActivity(tx, this.domain, {
        type: 'delete',
        actorId: currentActorId,
        objectType: 'Note',
        objectId: id,
        objectUri: post.uri,
      });
    });
    void this.search.removePost(id);
    return { deleted: true };
  }

  async setPinned(currentActorId: string, postId: string, pinned: boolean) {
    const [post] = await this.db
      .select({
        id: schema.posts.id,
        actorId: schema.posts.actorId,
        communityId: schema.posts.communityId,
        deletedAt: schema.posts.deletedAt,
      })
      .from(schema.posts)
      .where(eq(schema.posts.id, postId))
      .limit(1);
    if (!post || post.deletedAt) throw new NotFoundException('post not found');
    if (post.actorId !== currentActorId) {
      if (!post.communityId) throw new ForbiddenException('not your post');
      const canModerate =
        (await this.communities.isModerator(post.communityId, currentActorId)) ||
        (await this.permissions.can(post.communityId, currentActorId, 'MANAGE_MESSAGES'));
      if (!canModerate) throw new ForbiddenException('not your post');
    }
    await this.db
      .update(schema.posts)
      .set({ pinnedAt: pinned ? new Date() : null })
      .where(eq(schema.posts.id, postId));
    return this.serialize(postId, currentActorId);
  }

  async react(currentActorId: string, postId: string, dto: ReactDto) {
    const emoji = dto.emoji?.trim() || DEFAULT_EMOJI;
    const [post] = await this.db
      .select({ id: schema.posts.id, actorId: schema.posts.actorId })
      .from(schema.posts)
      .where(and(eq(schema.posts.id, postId), isNull(schema.posts.deletedAt)))
      .limit(1);
    if (!post) throw new NotFoundException('post not found');

    const [existing] = await this.db
      .select({ id: schema.reactions.id })
      .from(schema.reactions)
      .where(
        and(
          eq(schema.reactions.actorId, currentActorId),
          eq(schema.reactions.postId, postId),
          eq(schema.reactions.emoji, emoji),
        ),
      )
      .limit(1);
    if (existing) return this.reactionSummary(postId, currentActorId);

    let notif: CreatedNotification | null = null;
    await this.db.transaction(async (tx) => {
      await tx
        .insert(schema.reactions)
        .values({ id: uuidv7(), actorId: currentActorId, postId, emoji });
      await tx
        .update(schema.posts)
        .set({ reactionCount: sql`${schema.posts.reactionCount} + 1` })
        .where(eq(schema.posts.id, postId));
      await recordActivity(tx, this.domain, {
        type: 'like',
        actorId: currentActorId,
        objectType: 'Note',
        objectId: postId,
      });

      // Notify the post author of a reaction (skip self-reactions).
      if (post.actorId !== currentActorId) {
        const recipientId = await accountIdForActor(tx, post.actorId);
        if (recipientId) {
          notif = await this.notifications.create(tx, {
            accountId: recipientId,
            type: 'reaction',
            actorId: currentActorId,
            postId,
            data: { emoji },
          });
        }
      }
    });

    if (notif) await this.notifications.emitCreated(notif);
    return this.reactionSummary(postId, currentActorId);
  }

  async unreact(currentActorId: string, postId: string, emoji?: string) {
    const condition = emoji
      ? and(
          eq(schema.reactions.actorId, currentActorId),
          eq(schema.reactions.postId, postId),
          eq(schema.reactions.emoji, emoji),
        )
      : and(eq(schema.reactions.actorId, currentActorId), eq(schema.reactions.postId, postId));

    const removed = await this.db.delete(schema.reactions).where(condition).returning({
      id: schema.reactions.id,
    });
    if (removed.length > 0) {
      await this.db
        .update(schema.posts)
        .set({ reactionCount: sql`GREATEST(${schema.posts.reactionCount} - ${removed.length}, 0)` })
        .where(eq(schema.posts.id, postId));
    }
    return this.reactionSummary(postId, currentActorId);
  }

  /**
   * Repost ("转发") a post: creates a lightweight content-less post row pointing
   * at the target via `repostOfId`, so it surfaces in followers' home timelines.
   * Idempotent — reposting again returns the existing one.
   */
  async repost(currentActorId: string, postId: string) {
    const domain = this.domain;
    const [target] = await this.db
      .select()
      .from(schema.posts)
      .where(and(eq(schema.posts.id, postId), isNull(schema.posts.deletedAt)))
      .limit(1);
    if (!target) throw new NotFoundException('post not found');
    if (target.repostOfId) throw new BadRequestException('cannot repost a repost');

    const [existing] = await this.db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(
        and(
          eq(schema.posts.actorId, currentActorId),
          eq(schema.posts.repostOfId, postId),
          isNull(schema.posts.deletedAt),
        ),
      )
      .limit(1);
    if (existing) return this.serialize(existing.id, currentActorId);

    const id = uuidv7();
    let notif: CreatedNotification | null = null;
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.posts).values({
        id,
        actorId: currentActorId,
        type: target.type,
        uri: postUri(domain, id),
        url: postUri(domain, id),
        visibility: target.visibility,
        repostOfId: postId,
      });
      await tx
        .update(schema.posts)
        .set({ repostCount: sql`${schema.posts.repostCount} + 1` })
        .where(eq(schema.posts.id, postId));
      await recordActivity(tx, domain, {
        type: 'announce',
        actorId: currentActorId,
        objectId: postId,
        objectUri: target.uri,
      });
      // Notify the original author (skip self-reposts).
      if (target.actorId !== currentActorId) {
        const recipientId = await accountIdForActor(tx, target.actorId);
        if (recipientId) {
          notif = await this.notifications.create(tx, {
            accountId: recipientId,
            type: 'repost',
            actorId: currentActorId,
            postId,
          });
        }
      }
    });

    if (notif) await this.notifications.emitCreated(notif);
    const serialized = await this.serialize(id, currentActorId);
    await this.publishPostCreated(serialized, null, null);
    return serialized;
  }

  /** Undo a repost. Returns the target post's fresh state. */
  async unrepost(currentActorId: string, postId: string) {
    const removed = await this.db
      .delete(schema.posts)
      .where(and(eq(schema.posts.actorId, currentActorId), eq(schema.posts.repostOfId, postId)))
      .returning({ id: schema.posts.id });
    if (removed.length > 0) {
      await this.db
        .update(schema.posts)
        .set({ repostCount: sql`GREATEST(${schema.posts.repostCount} - ${removed.length}, 0)` })
        .where(eq(schema.posts.id, postId));
    }
    return this.serialize(postId, currentActorId);
  }

  async bookmark(accountId: string, actorId: string, postId: string) {
    const [post] = await this.db
      .select({ id: schema.posts.id })
      .from(schema.posts)
      .where(and(eq(schema.posts.id, postId), isNull(schema.posts.deletedAt)))
      .limit(1);
    if (!post) throw new NotFoundException('post not found');
    await this.db
      .insert(schema.bookmarks)
      .values({ id: uuidv7(), accountId, postId })
      .onConflictDoNothing();
    return this.serialize(postId, actorId, accountId);
  }

  async unbookmark(accountId: string, actorId: string, postId: string) {
    await this.db
      .delete(schema.bookmarks)
      .where(and(eq(schema.bookmarks.accountId, accountId), eq(schema.bookmarks.postId, postId)));
    return this.serialize(postId, actorId, accountId);
  }

  // --- helpers ---

  /** Fresh per-emoji reaction summary for a single post, from the viewer's perspective. */
  private async reactionSummary(postId: string, viewerActorId: string) {
    const groups =
      (await reactionGroupsForPosts(this.db, [postId], viewerActorId)).get(postId) ?? [];
    return {
      reactions: groups,
      reactionCount: groups.reduce((sum, g) => sum + g.count, 0),
      reacted: groups.some((g) => g.me),
    };
  }

  private async serialize(id: string, viewerActorId?: string, viewerAccountId?: string) {
    const [row] = await this.db
      .select({ post: schema.posts, author: schema.actors })
      .from(schema.posts)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.posts.actorId))
      .where(eq(schema.posts.id, id))
      .limit(1);
    if (!row || row.post.deletedAt) throw new NotFoundException('post not found');

    let community = null;
    if (row.post.communityId) {
      [community] = await this.db
        .select()
        .from(schema.communities)
        .where(eq(schema.communities.id, row.post.communityId))
        .limit(1);
    }
    let channel = null;
    if (row.post.channelId) {
      [channel] = await this.db
        .select()
        .from(schema.channels)
        .where(eq(schema.channels.id, row.post.channelId))
        .limit(1);
    }

    const reactions = (await reactionGroupsForPosts(this.db, [id], viewerActorId)).get(id);
    const media = await this.media.forPosts([id]);
    const tags = (await tagsForPosts(this.db, [id])).get(id);
    const serialized = serializePost(row.post, row.author, {
      community,
      channel,
      reactions,
      media: media.get(id),
      tags,
    });
    await hydrateReposts(this.db, this.media, [serialized], viewerActorId);
    await hydrateBookmarks(this.db, [serialized], viewerAccountId);
    return serialized;
  }

  private async assertMembership(communityId: string, actorId: string) {
    const [m] = await this.db
      .select({ id: schema.memberships.id })
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, communityId),
          eq(schema.memberships.actorId, actorId),
          eq(schema.memberships.status, 'active'),
        ),
      )
      .limit(1);
    if (!m) throw new ForbiddenException('must be a community member to post here');
  }
}
