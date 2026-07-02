import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, isNull, schema } from '@social/db';
import { DOMAIN_EVENTS, type DomainEvent } from '@social/types';
import { v7 as uuidv7 } from 'uuid';
import { BUS, type Publisher } from '../bus/bus.module';
import { accountIdForActor } from '../common/accounts';
import { beforeCursor, encodeCursor } from '../common/cursor';
import { parseMentions } from '../common/mentions';
import { serializeChatMessage } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';
import {
  type CreatedNotification,
  NotificationsService,
} from '../notifications/notifications.service';
import { PermissionsService } from '../permissions/permissions.service';
import type { SendMessageDto } from './dto';

interface PageOpts {
  limit?: number | string;
  before?: string;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger('ChatService');

  constructor(
    @Inject(DB) private readonly db: DbClient,
    @Inject(BUS) private readonly bus: Publisher,
    private readonly permissions: PermissionsService,
    private readonly notifications: NotificationsService,
  ) {}

  async send(actorId: string, channelId: string, dto: SendMessageDto) {
    const channel = await this.chatChannel(channelId);
    await this.assertMember(channel.communityId, actorId);
    await this.permissions.assert(channel.communityId, actorId, 'SEND_MESSAGES');

    const [community] = await this.db
      .select({ slug: schema.communities.slug, name: schema.communities.name })
      .from(schema.communities)
      .where(eq(schema.communities.id, channel.communityId))
      .limit(1);

    const id = uuidv7();
    const createdAt = new Date();
    const content = dto.content.trim();
    const pendingNotifs: CreatedNotification[] = [];
    const mentionedUsernames = parseMentions(content);

    await this.db.transaction(async (tx) => {
      await tx.insert(schema.chatMessages).values({ id, channelId, actorId, content, createdAt });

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
        if (!mentioned || mentioned.id === actorId) continue;
        const recipientId = await accountIdForActor(tx, mentioned.id);
        if (!recipientId) continue;
        pendingNotifs.push(
          await this.notifications.create(tx, {
            accountId: recipientId,
            type: 'mention',
            actorId,
            data: {
              source: 'chat',
              channelId,
              messageId: id,
              communitySlug: community?.slug,
              communityName: community?.name,
            },
          }),
        );
      }
    });

    const [author] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, actorId))
      .limit(1);
    const message = serializeChatMessage(
      { id, channelId, actorId, content, createdAt, editedAt: null, deletedAt: null },
      author!,
    );

    for (const n of pendingNotifs) await this.notifications.emitCreated(n);
    await this.publish(channel.communityId, channelId, message);
    return message;
  }

  async history(actorId: string, channelId: string, opts: PageOpts) {
    const channel = await this.chatChannel(channelId);
    await this.assertMember(channel.communityId, actorId);
    await this.permissions.assert(channel.communityId, actorId, 'VIEW_CHANNELS');

    const limit = this.clampLimit(opts.limit);
    const conditions = [
      eq(schema.chatMessages.channelId, channelId),
      isNull(schema.chatMessages.deletedAt),
    ];
    const cursorCond = beforeCursor(
      schema.chatMessages.createdAt,
      schema.chatMessages.id,
      opts.before,
    );
    if (cursorCond) conditions.push(cursorCond);

    const rows = await this.db
      .select({ message: schema.chatMessages, author: schema.actors })
      .from(schema.chatMessages)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.chatMessages.actorId))
      .where(and(...conditions))
      .orderBy(desc(schema.chatMessages.createdAt), desc(schema.chatMessages.id))
      .limit(limit);

    const items = rows.map((r) => serializeChatMessage(r.message, r.author));
    const last = rows.at(-1);
    const nextCursor =
      rows.length === limit && last ? encodeCursor(last.message.createdAt, last.message.id) : null;
    return { items, nextCursor };
  }

  // --- helpers ---

  private async chatChannel(channelId: string) {
    const [channel] = await this.db
      .select({
        id: schema.channels.id,
        communityId: schema.channels.communityId,
        type: schema.channels.type,
      })
      .from(schema.channels)
      .where(eq(schema.channels.id, channelId))
      .limit(1);
    if (!channel) throw new NotFoundException('channel not found');
    if (channel.type !== 'chat') throw new BadRequestException('not a chat channel');
    return channel;
  }

  private async assertMember(communityId: string, actorId: string) {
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
    if (!m) throw new ForbiddenException('must be a community member to chat here');
  }

  private async publish(communityId: string, channelId: string, message: unknown) {
    const event: DomainEvent = {
      name: DOMAIN_EVENTS.ChatMessageCreated,
      id: uuidv7(),
      occurredAt: new Date().toISOString(),
      payload: { channelId, communityId, message },
    };
    try {
      await this.bus.publish(event);
    } catch (err) {
      this.logger.warn(`chat publish failed (non-fatal): ${(err as Error).message}`);
    }
  }

  private clampLimit(limit?: number | string): number {
    const n = Number(limit ?? 30);
    if (Number.isNaN(n)) return 30;
    return Math.min(Math.max(Math.trunc(n), 1), 100);
  }
}
