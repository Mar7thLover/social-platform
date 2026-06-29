import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, asc, desc, eq, schema, sql } from '@social/db';
import { ROLE_RANK, roleAtLeast, type MembershipRole } from '@social/types';
import { v7 as uuidv7 } from 'uuid';
import { accountIdForActor } from '../common/accounts';
import { recordActivity } from '../common/activity-log';
import { generateActorKeyPair } from '../common/keys';
import { serializeActor, serializeChannel, serializeCommunity } from '../common/serializers';
import { communityActorUris } from '../common/uris';
import { DB, type DbClient } from '../db/db.module';
import { type CreatedNotification, NotificationsService } from '../notifications/notifications.service';
import { PermissionsService } from '../permissions/permissions.service';
import { SearchService } from '../search/search.service';
import type {
  CreateChannelDto,
  CreateCommunityDto,
  UpdateChannelDto,
  UpdateCommunityDto,
} from './dto';

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || `ch-${uuidv7().slice(0, 8)}`;
}

@Injectable()
export class CommunitiesService {
  constructor(
    @Inject(DB) private readonly db: DbClient,
    private readonly config: ConfigService,
    private readonly search: SearchService,
    private readonly permissions: PermissionsService,
    private readonly notifications: NotificationsService,
  ) {}

  private get domain(): string {
    return this.config.getOrThrow<string>('INSTANCE_DOMAIN');
  }

  async createCommunity(currentActorId: string, dto: CreateCommunityDto) {
    const slug = dto.slug.toLowerCase();
    const domain = this.domain;

    const [slugTaken] = await this.db
      .select({ id: schema.communities.id })
      .from(schema.communities)
      .where(eq(schema.communities.slug, slug))
      .limit(1);
    if (slugTaken) throw new ConflictException('community slug already taken');

    // Communities share the actor username namespace on a host.
    const [nameTaken] = await this.db
      .select({ id: schema.actors.id })
      .from(schema.actors)
      .where(and(eq(schema.actors.username, slug), eq(schema.actors.host, domain)))
      .limit(1);
    if (nameTaken) throw new ConflictException('name conflicts with an existing actor');

    const keys = generateActorKeyPair();
    const uris = communityActorUris(domain, slug);
    const actorId = uuidv7();
    const communityId = uuidv7();

    await this.db.transaction(async (tx) => {
      await tx.insert(schema.actors).values({
        id: actorId,
        type: 'community',
        username: slug,
        host: domain,
        isLocal: true,
        uri: uris.uri,
        url: uris.url,
        inboxUrl: uris.inboxUrl,
        outboxUrl: uris.outboxUrl,
        sharedInboxUrl: uris.sharedInboxUrl,
        followersUrl: uris.followersUrl,
        followingUrl: uris.followingUrl,
        publicKeyPem: keys.publicKeyPem,
        privateKeyPem: keys.privateKeyPem,
        displayName: dto.name,
        summary: dto.description,
      });
      await tx.insert(schema.communities).values({
        id: communityId,
        actorId,
        slug,
        name: dto.name,
        description: dto.description,
        ownerActorId: currentActorId,
        visibility: dto.visibility ?? 'public',
        joinPolicy: dto.joinPolicy ?? 'open',
        memberCount: 1,
      });
      await tx.insert(schema.channels).values({
        id: uuidv7(),
        communityId,
        type: 'feed',
        slug: 'general',
        name: '综合',
        isDefault: true,
        position: 0,
      });
      await tx.insert(schema.memberships).values({
        id: uuidv7(),
        communityId,
        actorId: currentActorId,
        role: 'owner',
        status: 'active',
      });
      // The implicit "@everyone" role applied to every member. Baseline grants
      // let normal members view/post/chat before any custom roles exist.
      await tx.insert(schema.roles).values({
        id: uuidv7(),
        communityId,
        name: '@everyone',
        position: 0,
        permissions: ['VIEW_CHANNELS', 'CREATE_POSTS', 'SEND_MESSAGES'],
        isDefault: true,
      });
      await recordActivity(tx, domain, {
        type: 'create',
        actorId: currentActorId,
        objectType: 'Group',
        objectId: communityId,
        objectUri: uris.uri,
      });
    });

    void this.search.indexActor(actorId);
    return this.getCommunity(slug, currentActorId);
  }

  async getCommunity(slug: string, viewerActorId?: string) {
    const [community] = await this.db
      .select()
      .from(schema.communities)
      .where(eq(schema.communities.slug, slug.toLowerCase()))
      .limit(1);
    if (!community) throw new NotFoundException('community not found');

    const [actor] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, community.actorId))
      .limit(1);

    const channels = await this.db
      .select()
      .from(schema.channels)
      .where(eq(schema.channels.communityId, community.id))
      .orderBy(asc(schema.channels.position));

    let membershipStatus: string | null = null;
    let myRole: string | null = null;
    let myPermissions: string[] = [];
    if (viewerActorId) {
      const [m] = await this.db
        .select({ status: schema.memberships.status, role: schema.memberships.role })
        .from(schema.memberships)
        .where(
          and(
            eq(schema.memberships.communityId, community.id),
            eq(schema.memberships.actorId, viewerActorId),
          ),
        )
        .limit(1);
      membershipStatus = m?.status ?? null;
      myRole = m?.status === 'active' ? m.role : null;
      if (m?.status === 'active') {
        const effective = await this.permissions.effectivePermissions(community.id, viewerActorId);
        myPermissions = [...effective];
      }
    }

    return serializeCommunity(community, actor!, channels, {
      joined: membershipStatus === 'active',
      membershipStatus,
      myRole,
      myPermissions,
    });
  }

  /** Edit community profile + policies. Requires MANAGE_COMMUNITY in the community. */
  async updateCommunity(currentActorId: string, slug: string, dto: UpdateCommunityDto) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_COMMUNITY');

    const patch: Partial<typeof schema.communities.$inferInsert> = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.description !== undefined) patch.description = dto.description;
    if (dto.iconUrl !== undefined) patch.iconUrl = dto.iconUrl;
    if (dto.bannerUrl !== undefined) patch.bannerUrl = dto.bannerUrl;
    if (dto.visibility !== undefined) patch.visibility = dto.visibility;
    if (dto.joinPolicy !== undefined) patch.joinPolicy = dto.joinPolicy;
    if (dto.isDiscoverable !== undefined) patch.isDiscoverable = dto.isDiscoverable;

    if (Object.keys(patch).length > 0) {
      await this.db
        .update(schema.communities)
        .set(patch)
        .where(eq(schema.communities.id, community.id));

      // Keep the backing actor's display fields + search index in sync.
      const actorPatch: Partial<typeof schema.actors.$inferInsert> = {};
      if (dto.name !== undefined) actorPatch.displayName = dto.name;
      if (dto.description !== undefined) actorPatch.summary = dto.description;
      if (dto.iconUrl !== undefined) actorPatch.avatarUrl = dto.iconUrl;
      if (dto.bannerUrl !== undefined) actorPatch.headerUrl = dto.bannerUrl;
      if (Object.keys(actorPatch).length > 0) {
        await this.db
          .update(schema.actors)
          .set(actorPatch)
          .where(eq(schema.actors.id, community.actorId));
      }
      void this.search.indexActor(community.actorId);
    }

    return this.getCommunity(community.slug, currentActorId);
  }

  async listCommunities() {
    const rows = await this.db
      .select({ community: schema.communities, actor: schema.actors })
      .from(schema.communities)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.communities.actorId))
      .where(eq(schema.communities.isDiscoverable, true))
      .orderBy(desc(schema.communities.memberCount))
      .limit(50);
    return rows.map((r) => serializeCommunity(r.community, r.actor));
  }

  async joinCommunity(currentActorId: string, slug: string) {
    const community = await this.findCommunityRow(slug);

    const [existing] = await this.db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, community.id),
          eq(schema.memberships.actorId, currentActorId),
        ),
      )
      .limit(1);
    if (existing) return { status: existing.status };

    if (community.joinPolicy === 'closed') {
      throw new ForbiddenException('this community is not accepting new members');
    }

    const status = community.joinPolicy === 'open' ? 'active' : 'pending';
    let notif: CreatedNotification | null = null;
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.memberships).values({
        id: uuidv7(),
        communityId: community.id,
        actorId: currentActorId,
        role: 'member',
        status,
      });
      if (status === 'active') {
        await tx
          .update(schema.communities)
          .set({ memberCount: sql`${schema.communities.memberCount} + 1` })
          .where(eq(schema.communities.id, community.id));
      }
      await recordActivity(tx, this.domain, {
        type: 'join',
        actorId: currentActorId,
        targetUri: communityActorUris(this.domain, community.slug).uri,
      });

      if (status === 'pending') {
        const ownerAccountId = await accountIdForActor(tx, community.ownerActorId);
        if (ownerAccountId) {
          notif = await this.notifications.create(tx, {
            accountId: ownerAccountId,
            type: 'join_request',
            actorId: currentActorId,
            data: { communitySlug: community.slug, communityName: community.name },
          });
        }
      }
    });
    if (notif) await this.notifications.emitCreated(notif);
    return { status };
  }

  async leaveCommunity(currentActorId: string, slug: string) {
    const community = await this.findCommunityRow(slug);
    if (community.ownerActorId === currentActorId) {
      throw new ForbiddenException('owner cannot leave their own community');
    }

    const [membership] = await this.db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, community.id),
          eq(schema.memberships.actorId, currentActorId),
        ),
      )
      .limit(1);
    if (!membership) return { left: false };

    await this.db.transaction(async (tx) => {
      await tx.delete(schema.memberships).where(eq(schema.memberships.id, membership.id));
      if (membership.status === 'active') {
        await tx
          .update(schema.communities)
          .set({ memberCount: sql`GREATEST(${schema.communities.memberCount} - 1, 0)` })
          .where(eq(schema.communities.id, community.id));
      }
    });
    return { left: true };
  }

  async reviewMembership(
    currentActorId: string,
    slug: string,
    targetActorId: string,
    action: 'approve' | 'reject',
  ) {
    const community = await this.findCommunityRow(slug);
    await this.assertRole(community.id, currentActorId, 'admin');

    const [membership] = await this.db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, community.id),
          eq(schema.memberships.actorId, targetActorId),
          eq(schema.memberships.status, 'pending'),
        ),
      )
      .limit(1);
    if (!membership) throw new NotFoundException('pending membership not found');

    if (action === 'approve') {
      await this.db.transaction(async (tx) => {
        await tx
          .update(schema.memberships)
          .set({ status: 'active' })
          .where(eq(schema.memberships.id, membership.id));
        await tx
          .update(schema.communities)
          .set({ memberCount: sql`${schema.communities.memberCount} + 1` })
          .where(eq(schema.communities.id, community.id));
        await this.notifications.deleteJoinRequest(tx, targetActorId, slug);
      });
      return { status: 'active' as const };
    }

    await this.db.transaction(async (tx) => {
      await tx.delete(schema.memberships).where(eq(schema.memberships.id, membership.id));
      await this.notifications.deleteJoinRequest(tx, targetActorId, slug);
    });
    return { status: 'rejected' as const };
  }

  async setMemberRole(
    currentActorId: string,
    slug: string,
    targetActorId: string,
    role: MembershipRole,
  ) {
    const community = await this.findCommunityRow(slug);
    const me = await this.assertRole(community.id, currentActorId, 'admin');

    if (role === 'owner') throw new BadRequestException('cannot assign the owner role');
    if (targetActorId === community.ownerActorId) {
      throw new ForbiddenException('cannot change the owner');
    }
    if (targetActorId === currentActorId) {
      throw new BadRequestException('cannot change your own role');
    }

    const [target] = await this.db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, community.id),
          eq(schema.memberships.actorId, targetActorId),
        ),
      )
      .limit(1);
    if (!target) throw new NotFoundException('member not found');

    // Can only manage members below your rank, and grant roles below your rank.
    if (ROLE_RANK[target.role] >= ROLE_RANK[me.role]) {
      throw new ForbiddenException('cannot manage a member at or above your role');
    }
    if (ROLE_RANK[role] >= ROLE_RANK[me.role]) {
      throw new ForbiddenException('cannot grant a role at or above your own');
    }

    await this.db
      .update(schema.memberships)
      .set({ role })
      .where(eq(schema.memberships.id, target.id));
    return { role };
  }

  /** Whether an actor is an active moderator (or higher) of a community. */
  async isModerator(communityId: string, actorId: string): Promise<boolean> {
    const [m] = await this.db
      .select({ role: schema.memberships.role })
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, communityId),
          eq(schema.memberships.actorId, actorId),
          eq(schema.memberships.status, 'active'),
        ),
      )
      .limit(1);
    return !!m && roleAtLeast(m.role, 'moderator');
  }

  async listMembers(slug: string) {
    const community = await this.findCommunityRow(slug);
    const rows = await this.db
      .select({ membership: schema.memberships, actor: schema.actors })
      .from(schema.memberships)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.memberships.actorId))
      .where(eq(schema.memberships.communityId, community.id))
      .limit(100);
    return rows.map((r) => ({
      role: r.membership.role,
      status: r.membership.status,
      joinedAt: r.membership.joinedAt,
      actor: serializeActor(r.actor),
    }));
  }

  async listChannels(slug: string) {
    const community = await this.findCommunityRow(slug);
    const channels = await this.db
      .select()
      .from(schema.channels)
      .where(eq(schema.channels.communityId, community.id))
      .orderBy(asc(schema.channels.position));
    return channels.map(serializeChannel);
  }

  async createChannel(currentActorId: string, slug: string, dto: CreateChannelDto) {
    const community = await this.findCommunityRow(slug);
    await this.assertRole(community.id, currentActorId, 'moderator');

    const chSlug = (dto.slug ?? slugify(dto.name)).toLowerCase();
    const [taken] = await this.db
      .select({ id: schema.channels.id })
      .from(schema.channels)
      .where(and(eq(schema.channels.communityId, community.id), eq(schema.channels.slug, chSlug)))
      .limit(1);
    if (taken) throw new ConflictException('channel slug already exists in this community');

    const countRows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.channels)
      .where(eq(schema.channels.communityId, community.id));
    const position = countRows[0]?.count ?? 0;

    const id = uuidv7();
    const [channel] = await this.db
      .insert(schema.channels)
      .values({
        id,
        communityId: community.id,
        type: dto.type,
        slug: chSlug,
        name: dto.name,
        topic: dto.topic,
        position,
      })
      .returning();
    return serializeChannel(channel!);
  }

  async updateChannel(
    currentActorId: string,
    slug: string,
    channelId: string,
    dto: UpdateChannelDto,
  ) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_CHANNELS');
    const channel = await this.findChannelRow(community.id, channelId);

    const patch: Partial<typeof schema.channels.$inferInsert> = {};
    if (dto.name !== undefined) patch.name = dto.name;
    if (dto.topic !== undefined) patch.topic = dto.topic;
    if (Object.keys(patch).length === 0) return serializeChannel(channel);

    const [updated] = await this.db
      .update(schema.channels)
      .set(patch)
      .where(eq(schema.channels.id, channel.id))
      .returning();
    return serializeChannel(updated!);
  }

  async deleteChannel(currentActorId: string, slug: string, channelId: string) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_CHANNELS');
    const channel = await this.findChannelRow(community.id, channelId);
    if (channel.isDefault) {
      throw new BadRequestException('cannot delete the default channel — set another default first');
    }
    const countRows = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.channels)
      .where(eq(schema.channels.communityId, community.id));
    if ((countRows[0]?.count ?? 0) <= 1) {
      throw new BadRequestException('a community must keep at least one channel');
    }
    await this.db.delete(schema.channels).where(eq(schema.channels.id, channel.id));
    return { deleted: true };
  }

  async setDefaultChannel(currentActorId: string, slug: string, channelId: string) {
    const community = await this.findCommunityRow(slug);
    await this.permissions.assert(community.id, currentActorId, 'MANAGE_CHANNELS');
    const channel = await this.findChannelRow(community.id, channelId);

    await this.db.transaction(async (tx) => {
      await tx
        .update(schema.channels)
        .set({ isDefault: false })
        .where(
          and(
            eq(schema.channels.communityId, community.id),
            eq(schema.channels.isDefault, true),
          ),
        );
      await tx
        .update(schema.channels)
        .set({ isDefault: true })
        .where(eq(schema.channels.id, channel.id));
    });
    return { defaultChannelId: channel.id };
  }

  /** Permanently delete a community (owner only). Cascades channels/memberships/roles. */
  async deleteCommunity(currentActorId: string, slug: string) {
    const community = await this.findCommunityRow(slug);
    if (community.ownerActorId !== currentActorId) {
      throw new ForbiddenException('only the owner can delete the community');
    }
    await this.db.transaction(async (tx) => {
      // Community FK cascades drop channels/memberships/roles; the backing actor
      // is removed too so its handle frees up. Posts keep (communityId → null).
      await tx.delete(schema.communities).where(eq(schema.communities.id, community.id));
      await tx.delete(schema.actors).where(eq(schema.actors.id, community.actorId));
    });
    void this.search.removeActor(community.actorId);
    return { deleted: true };
  }

  // --- helpers ---

  private async findCommunityRow(slug: string) {
    const [community] = await this.db
      .select()
      .from(schema.communities)
      .where(eq(schema.communities.slug, slug.toLowerCase()))
      .limit(1);
    if (!community) throw new NotFoundException('community not found');
    return community;
  }

  private async findChannelRow(communityId: string, channelId: string) {
    const [channel] = await this.db
      .select()
      .from(schema.channels)
      .where(and(eq(schema.channels.id, channelId), eq(schema.channels.communityId, communityId)))
      .limit(1);
    if (!channel) throw new NotFoundException('channel not found');
    return channel;
  }

  private async assertRole(communityId: string, actorId: string, min: MembershipRole) {
    const [membership] = await this.db
      .select()
      .from(schema.memberships)
      .where(
        and(
          eq(schema.memberships.communityId, communityId),
          eq(schema.memberships.actorId, actorId),
          eq(schema.memberships.status, 'active'),
        ),
      )
      .limit(1);
    if (!membership || !roleAtLeast(membership.role, min)) {
      throw new ForbiddenException('insufficient permissions in this community');
    }
    return membership;
  }
}
