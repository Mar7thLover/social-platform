import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, desc, eq, inArray, isNull, schema, sql } from '@social/db';
import { DOMAIN_EVENTS, type DomainEvent, type NotificationType } from '@social/types';
import { v7 as uuidv7 } from 'uuid';
import { BUS, type Publisher } from '../bus/bus.module';
import { beforeCursor, encodeCursor } from '../common/cursor';
import { serializeNotification } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';

/** Accepts either the root client or a transaction — both expose `.insert`. */
type Inserter = Pick<DbClient, 'insert'>;
/** Accepts either the root client or a transaction — both expose `.delete`. */
type Deleter = Pick<DbClient, 'delete'>;

export interface CreateNotificationParams {
  /** Recipient account. */
  accountId: string;
  type: NotificationType;
  /** Actor that triggered it (the reactor/replier/follower). */
  actorId?: string;
  postId?: string;
  data?: Record<string, unknown>;
}

/** A freshly-created notification row, returned so callers can publish it post-commit. */
export interface CreatedNotification {
  id: string;
  accountId: string;
  type: NotificationType;
  actorId: string | null;
  postId: string | null;
  createdAt: string;
}

export interface NotificationPageOpts {
  limit?: number | string;
  before?: string;
}

@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('NotificationsService');

  constructor(
    @Inject(DB) private readonly db: DbClient,
    @Inject(BUS) private readonly bus: Publisher,
  ) {}

  /**
   * Append a notification row and return it. Designed to be called inside another
   * service's transaction (pass the `tx`) so it commits atomically with the
   * triggering write — mirrors `recordActivity`. Publish the returned row with
   * {@link emitCreated} *after* the transaction commits.
   */
  async create(db: Inserter, params: CreateNotificationParams): Promise<CreatedNotification> {
    const id = uuidv7();
    const createdAt = new Date();
    await db.insert(schema.notifications).values({
      id,
      accountId: params.accountId,
      type: params.type,
      actorId: params.actorId ?? null,
      postId: params.postId ?? null,
      data: params.data ?? {},
      createdAt,
    });
    return {
      id,
      accountId: params.accountId,
      type: params.type,
      actorId: params.actorId ?? null,
      postId: params.postId ?? null,
      createdAt: createdAt.toISOString(),
    };
  }

  /** Publish a created notification onto the event bus for realtime delivery. Best-effort. */
  async emitCreated(notification: CreatedNotification): Promise<void> {
    const event: DomainEvent = {
      name: DOMAIN_EVENTS.NotificationCreated,
      id: uuidv7(),
      occurredAt: notification.createdAt,
      payload: { recipientAccountId: notification.accountId, notification },
    };
    try {
      await this.bus.publish(event);
    } catch (err) {
      this.logger.warn(`emitCreated failed (non-fatal): ${(err as Error).message}`);
    }
  }

  async list(accountId: string, opts: NotificationPageOpts) {
    const limit = this.clampLimit(opts.limit);
    const conditions = [eq(schema.notifications.accountId, accountId)];
    const cursorCond = beforeCursor(
      schema.notifications.createdAt,
      schema.notifications.id,
      opts.before,
    );
    if (cursorCond) conditions.push(cursorCond);

    const rows = await this.db
      .select({
        notification: schema.notifications,
        actor: schema.actors,
        post: schema.posts,
      })
      .from(schema.notifications)
      .leftJoin(schema.actors, eq(schema.actors.id, schema.notifications.actorId))
      .leftJoin(schema.posts, eq(schema.posts.id, schema.notifications.postId))
      .where(and(...conditions))
      .orderBy(desc(schema.notifications.createdAt), desc(schema.notifications.id))
      .limit(limit);

    const items = rows.map((r) => serializeNotification(r.notification, r.actor, r.post));
    const last = rows.at(-1);
    const nextCursor =
      rows.length === limit && last
        ? encodeCursor(last.notification.createdAt, last.notification.id)
        : null;
    return { items, nextCursor };
  }

  async unreadCount(accountId: string): Promise<{ count: number }> {
    const [row] = await this.db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(schema.notifications)
      .where(
        and(eq(schema.notifications.accountId, accountId), isNull(schema.notifications.readAt)),
      );
    return { count: row?.count ?? 0 };
  }

  /** Remove a handled follow request notification for the recipient. */
  async deleteFollowRequest(
    db: Deleter,
    recipientAccountId: string,
    followerActorId: string,
  ): Promise<void> {
    await db
      .delete(schema.notifications)
      .where(
        and(
          eq(schema.notifications.accountId, recipientAccountId),
          eq(schema.notifications.type, 'follow_request'),
          eq(schema.notifications.actorId, followerActorId),
        ),
      );
  }

  /** Remove handled join request notifications for a requester in a community. */
  async deleteJoinRequest(
    db: Deleter,
    requesterActorId: string,
    communitySlug: string,
  ): Promise<void> {
    await db
      .delete(schema.notifications)
      .where(
        and(
          eq(schema.notifications.type, 'join_request'),
          eq(schema.notifications.actorId, requesterActorId),
          sql`${schema.notifications.data}->>'communitySlug' = ${communitySlug}`,
        ),
      );
  }

  /** Mark the given ids read (scoped to this account), or all unread when ids is empty. */
  async markRead(accountId: string, ids?: string[]): Promise<{ updated: number }> {
    const conditions = [
      eq(schema.notifications.accountId, accountId),
      isNull(schema.notifications.readAt),
    ];
    if (ids && ids.length > 0) {
      conditions.push(inArray(schema.notifications.id, ids));
    }
    const updated = await this.db
      .update(schema.notifications)
      .set({ readAt: new Date() })
      .where(and(...conditions))
      .returning({ id: schema.notifications.id });
    return { updated: updated.length };
  }

  private clampLimit(limit?: number | string): number {
    const n = Number(limit ?? 20);
    if (Number.isNaN(n)) return 20;
    return Math.min(Math.max(Math.trunc(n), 1), 50);
  }
}
