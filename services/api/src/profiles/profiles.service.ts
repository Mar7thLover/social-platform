import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, eq, gte, isNull, schema, sql } from '@social/db';
import { serializeActor } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';
import { SearchService } from '../search/search.service';
import { TimelineService, type PageOpts } from '../timeline/timeline.service';
import type { UpdateProfileDto } from './dto';

@Injectable()
export class ProfilesService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly timeline: TimelineService,
    private readonly search: SearchService,
  ) {}

  private async resolveLocalActor(username: string) {
    const [actor] = await this.db
      .select()
      .from(schema.actors)
      .where(
        and(eq(schema.actors.username, username.toLowerCase()), eq(schema.actors.isLocal, true)),
      )
      .limit(1);
    if (!actor) throw new NotFoundException('user not found');
    return actor;
  }

  async getProfile(username: string, viewerActorId?: string) {
    const actor = await this.resolveLocalActor(username);

    let following = false;
    let followPending = false;
    if (viewerActorId && viewerActorId !== actor.id) {
      const [f] = await this.db
        .select({ state: schema.follows.state })
        .from(schema.follows)
        .where(
          and(
            eq(schema.follows.followerId, viewerActorId),
            eq(schema.follows.followeeId, actor.id),
          ),
        )
        .limit(1);
      following = f?.state === 'accepted';
      followPending = f?.state === 'pending';
    }

    return {
      actor: serializeActor(actor),
      following,
      followPending,
      isSelf: viewerActorId === actor.id,
    };
  }

  async getPosts(
    username: string,
    viewerActorId: string | undefined,
    opts: PageOpts,
    filter?: string,
    viewerAccountId?: string,
  ) {
    const actor = await this.resolveLocalActor(username);
    return this.timeline.userTimeline(
      actor.id,
      viewerActorId,
      opts,
      {
        mediaOnly: filter === 'media',
        pinnedOnly: filter === 'pinned',
      },
      viewerAccountId,
    );
  }

  /** Daily post counts over the last `days` days — feeds the activity heatmap. */
  async getActivity(username: string, days = 120) {
    const actor = await this.resolveLocalActor(username);
    const span = Math.min(Math.max(days, 1), 366);
    const since = new Date(Date.now() - span * 86400000);
    const rows = await this.db
      .select({
        date: sql<string>`to_char(${schema.posts.createdAt}, 'YYYY-MM-DD')`,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(schema.posts)
      .where(
        and(
          eq(schema.posts.actorId, actor.id),
          isNull(schema.posts.deletedAt),
          gte(schema.posts.createdAt, since),
        ),
      )
      .groupBy(sql`to_char(${schema.posts.createdAt}, 'YYYY-MM-DD')`);
    return { items: rows };
  }

  async updateProfile(actorId: string, dto: UpdateProfileDto) {
    const set: Partial<typeof schema.actors.$inferInsert> = {};
    if (dto.displayName !== undefined) set.displayName = dto.displayName;
    if (dto.summary !== undefined) set.summary = dto.summary;
    if (dto.avatarUrl !== undefined) set.avatarUrl = dto.avatarUrl;
    if (dto.headerUrl !== undefined) set.headerUrl = dto.headerUrl;
    if (dto.manuallyApprovesFollowers !== undefined) {
      set.manuallyApprovesFollowers = dto.manuallyApprovesFollowers;
    }

    if (Object.keys(set).length > 0) {
      const [updated] = await this.db
        .update(schema.actors)
        .set(set)
        .where(eq(schema.actors.id, actorId))
        .returning();
      if (!updated) throw new NotFoundException('actor not found');
      void this.search.indexActor(actorId);
      return serializeActor(updated);
    }

    const [actor] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, actorId))
      .limit(1);
    if (!actor) throw new NotFoundException('actor not found');
    return serializeActor(actor);
  }
}
