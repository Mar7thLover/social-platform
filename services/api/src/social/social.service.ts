import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, schema, sql } from '@social/db';
import { v7 as uuidv7 } from 'uuid';
import { accountIdForActor } from '../common/accounts';
import { recordActivity } from '../common/activity-log';
import { DB, type DbClient } from '../db/db.module';
import { type CreatedNotification, NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class SocialService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  private get domain(): string {
    return this.config.getOrThrow<string>('INSTANCE_DOMAIN');
  }

  async follow(currentActorId: string, targetActorId: string) {
    if (currentActorId === targetActorId) {
      throw new BadRequestException('cannot follow yourself');
    }
    const [target] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, targetActorId))
      .limit(1);
    if (!target) throw new NotFoundException('actor not found');

    const [existing] = await this.db
      .select({ id: schema.follows.id, state: schema.follows.state })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, currentActorId),
          eq(schema.follows.followeeId, targetActorId),
        ),
      )
      .limit(1);
    if (existing) return { following: existing.state === 'accepted', state: existing.state };

    const state = target.manuallyApprovesFollowers ? 'pending' : 'accepted';
    let notif: CreatedNotification | null = null;
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.follows).values({
        id: uuidv7(),
        followerId: currentActorId,
        followeeId: targetActorId,
        state,
      });
      if (state === 'accepted') {
        await tx
          .update(schema.actors)
          .set({ followingCount: sql`${schema.actors.followingCount} + 1` })
          .where(eq(schema.actors.id, currentActorId));
        await tx
          .update(schema.actors)
          .set({ followersCount: sql`${schema.actors.followersCount} + 1` })
          .where(eq(schema.actors.id, targetActorId));
      }
      await recordActivity(tx, this.domain, {
        type: 'follow',
        actorId: currentActorId,
        objectType: target.type === 'community' ? 'Group' : 'Person',
        objectId: targetActorId,
        objectUri: target.uri,
        targetUri: target.uri,
      });

      // Notify the followee (community actors have no account → skipped).
      const recipientId = await accountIdForActor(tx, targetActorId);
      if (recipientId) {
        notif = await this.notifications.create(tx, {
          accountId: recipientId,
          type: state === 'pending' ? 'follow_request' : 'follow',
          actorId: currentActorId,
        });
      }
    });

    if (notif) await this.notifications.emitCreated(notif);
    return { following: state === 'accepted', state };
  }

  async respondToFollowRequest(followeeActorId: string, followerActorId: string, accept: boolean) {
    const [row] = await this.db
      .select({ id: schema.follows.id, state: schema.follows.state })
      .from(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, followerActorId),
          eq(schema.follows.followeeId, followeeActorId),
          eq(schema.follows.state, 'pending'),
        ),
      )
      .limit(1);
    if (!row) throw new NotFoundException('follow request not found');

    if (accept) {
      await this.db.transaction(async (tx) => {
        await tx
          .update(schema.follows)
          .set({ state: 'accepted' })
          .where(eq(schema.follows.id, row.id));
        await tx
          .update(schema.actors)
          .set({ followingCount: sql`${schema.actors.followingCount} + 1` })
          .where(eq(schema.actors.id, followerActorId));
        await tx
          .update(schema.actors)
          .set({ followersCount: sql`${schema.actors.followersCount} + 1` })
          .where(eq(schema.actors.id, followeeActorId));
        const recipientId = await accountIdForActor(tx, followeeActorId);
        if (recipientId) {
          await this.notifications.deleteFollowRequest(tx, recipientId, followerActorId);
        }
      });
      return { following: true, state: 'accepted' as const };
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(schema.follows).where(eq(schema.follows.id, row.id));
      const recipientId = await accountIdForActor(tx, followeeActorId);
      if (recipientId) {
        await this.notifications.deleteFollowRequest(tx, recipientId, followerActorId);
      }
    });
    return { following: false, state: 'none' as const };
  }

  async unfollow(currentActorId: string, targetActorId: string) {
    const removed = await this.db
      .delete(schema.follows)
      .where(
        and(
          eq(schema.follows.followerId, currentActorId),
          eq(schema.follows.followeeId, targetActorId),
        ),
      )
      .returning({ id: schema.follows.id, state: schema.follows.state });

    if (removed.length > 0 && removed[0]!.state === 'accepted') {
      await this.db
        .update(schema.actors)
        .set({ followingCount: sql`GREATEST(${schema.actors.followingCount} - 1, 0)` })
        .where(eq(schema.actors.id, currentActorId));
      await this.db
        .update(schema.actors)
        .set({ followersCount: sql`GREATEST(${schema.actors.followersCount} - 1, 0)` })
        .where(eq(schema.actors.id, targetActorId));
    }
    return { following: false };
  }
}
