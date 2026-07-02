import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { and, desc, eq, gt, inArray, ne, or, schema, sql } from '@social/db';
import { DOMAIN_EVENTS, type DomainEvent } from '@social/types';
import { v7 as uuidv7 } from 'uuid';
import { BUS, type Publisher } from '../bus/bus.module';
import { accountIdForActor } from '../common/accounts';
import { beforeCursor, encodeCursor } from '../common/cursor';
import { serializeDmMessage, serializeDmThread } from '../common/serializers';
import { DB, type DbClient } from '../db/db.module';
import type { SendDmDto } from './dto';

interface PageOpts {
  limit?: number | string;
  before?: string;
}

@Injectable()
export class DmService {
  private readonly logger = new Logger('DmService');

  constructor(
    @Inject(DB) private readonly db: DbClient,
    @Inject(BUS) private readonly bus: Publisher,
  ) {}

  /** Get (or lazily create) the 1:1 thread between me and target, serialized. */
  async openWith(meActorId: string, targetActorId: string) {
    const thread = await this.getOrCreateThread(meActorId, targetActorId);
    const otherId = thread.actorAId === meActorId ? thread.actorBId : thread.actorAId;
    const other = await this.actor(otherId);
    const last = await this.lastMessage(thread.id);
    return serializeDmThread(thread, other, last);
  }

  async listThreads(meActorId: string) {
    const threads = await this.db
      .select()
      .from(schema.dmThreads)
      .where(or(eq(schema.dmThreads.actorAId, meActorId), eq(schema.dmThreads.actorBId, meActorId)))
      .orderBy(sql`coalesce(${schema.dmThreads.lastMessageAt}, ${schema.dmThreads.createdAt}) desc`)
      .limit(100);

    const otherIds = threads.map((t) => (t.actorAId === meActorId ? t.actorBId : t.actorAId));
    const others = otherIds.length
      ? await this.db.select().from(schema.actors).where(inArray(schema.actors.id, otherIds))
      : [];
    const byId = new Map(others.map((a) => [a.id, a]));

    const items = [];
    for (const t of threads) {
      const otherId = t.actorAId === meActorId ? t.actorBId : t.actorAId;
      const other = byId.get(otherId);
      if (!other) continue;
      const last = await this.lastMessage(t.id);
      const unread = await this.unreadCountForThread(t, meActorId);
      items.push(serializeDmThread(t, other, last, unread));
    }
    return { items };
  }

  /** Total unread DM messages for me across all threads (badge on the DM entry). */
  async unreadTotal(meActorId: string): Promise<{ count: number }> {
    const [row] = await this.db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(schema.dmMessages)
      .innerJoin(schema.dmThreads, eq(schema.dmThreads.id, schema.dmMessages.threadId))
      .where(
        and(
          or(eq(schema.dmThreads.actorAId, meActorId), eq(schema.dmThreads.actorBId, meActorId)),
          ne(schema.dmMessages.senderActorId, meActorId),
          sql`${schema.dmMessages.createdAt} > coalesce(
            case when ${schema.dmThreads.actorAId} = ${meActorId}
              then ${schema.dmThreads.aLastReadAt}
              else ${schema.dmThreads.bLastReadAt}
            end, 'epoch'::timestamptz)`,
        ),
      );
    return { count: row?.count ?? 0 };
  }

  /** Move my read watermark to now. */
  async markRead(meActorId: string, threadId: string): Promise<{ ok: true }> {
    const thread = await this.assertParticipant(threadId, meActorId);
    const patch =
      thread.actorAId === meActorId ? { aLastReadAt: new Date() } : { bLastReadAt: new Date() };
    await this.db.update(schema.dmThreads).set(patch).where(eq(schema.dmThreads.id, threadId));
    return { ok: true };
  }

  async history(meActorId: string, threadId: string, opts: PageOpts) {
    await this.assertParticipant(threadId, meActorId);
    const limit = this.clampLimit(opts.limit);
    const conditions = [eq(schema.dmMessages.threadId, threadId)];
    const cursorCond = beforeCursor(schema.dmMessages.createdAt, schema.dmMessages.id, opts.before);
    if (cursorCond) conditions.push(cursorCond);
    const rows = await this.db
      .select({ message: schema.dmMessages, sender: schema.actors })
      .from(schema.dmMessages)
      .innerJoin(schema.actors, eq(schema.actors.id, schema.dmMessages.senderActorId))
      .where(and(...conditions))
      .orderBy(desc(schema.dmMessages.createdAt), desc(schema.dmMessages.id))
      .limit(limit);
    const items = rows.map((r) => serializeDmMessage(r.message, r.sender));
    const last = rows.at(-1);
    const nextCursor =
      rows.length === limit && last ? encodeCursor(last.message.createdAt, last.message.id) : null;
    return { items, nextCursor };
  }

  async send(meActorId: string, threadId: string, dto: SendDmDto) {
    const thread = await this.assertParticipant(threadId, meActorId);

    const id = uuidv7();
    const createdAt = new Date();
    const content = dto.content.trim();
    await this.db
      .insert(schema.dmMessages)
      .values({ id, threadId, senderActorId: meActorId, content, createdAt });
    await this.db
      .update(schema.dmThreads)
      .set({ lastMessageAt: createdAt })
      .where(eq(schema.dmThreads.id, threadId));

    const sender = await this.actor(meActorId);
    const message = serializeDmMessage(
      { id, threadId, senderActorId: meActorId, content, createdAt },
      sender,
    );

    // Route to both participants' account rooms.
    const accountIds = (
      await Promise.all([
        accountIdForActor(this.db, thread.actorAId),
        accountIdForActor(this.db, thread.actorBId),
      ])
    ).filter((x): x is string => !!x);
    await this.publish(threadId, message, accountIds);
    return message;
  }

  // --- helpers ---

  private async getOrCreateThread(meActorId: string, targetActorId: string) {
    if (meActorId === targetActorId) throw new BadRequestException('cannot DM yourself');
    const target = await this.db
      .select({ id: schema.actors.id })
      .from(schema.actors)
      .where(eq(schema.actors.id, targetActorId))
      .limit(1);
    if (!target.length) throw new NotFoundException('user not found');

    const [actorAId, actorBId] = [meActorId, targetActorId].sort() as [string, string];
    const pairKey = `${actorAId}:${actorBId}`;
    const [existing] = await this.db
      .select()
      .from(schema.dmThreads)
      .where(eq(schema.dmThreads.pairKey, pairKey))
      .limit(1);
    if (existing) return existing;

    const [created] = await this.db
      .insert(schema.dmThreads)
      .values({ id: uuidv7(), pairKey, actorAId, actorBId })
      .returning();
    return created!;
  }

  private async assertParticipant(threadId: string, meActorId: string) {
    const [thread] = await this.db
      .select()
      .from(schema.dmThreads)
      .where(eq(schema.dmThreads.id, threadId))
      .limit(1);
    if (!thread) throw new NotFoundException('conversation not found');
    if (thread.actorAId !== meActorId && thread.actorBId !== meActorId) {
      throw new ForbiddenException('not a participant');
    }
    return thread;
  }

  private async actor(actorId: string) {
    const [a] = await this.db
      .select()
      .from(schema.actors)
      .where(eq(schema.actors.id, actorId))
      .limit(1);
    if (!a) throw new NotFoundException('actor not found');
    return a;
  }

  private async unreadCountForThread(
    thread: { id: string; actorAId: string; aLastReadAt: Date | null; bLastReadAt: Date | null },
    meActorId: string,
  ): Promise<number> {
    const myLastRead = thread.actorAId === meActorId ? thread.aLastReadAt : thread.bLastReadAt;
    const conditions = [
      eq(schema.dmMessages.threadId, thread.id),
      ne(schema.dmMessages.senderActorId, meActorId),
    ];
    if (myLastRead) conditions.push(gt(schema.dmMessages.createdAt, myLastRead));
    const [row] = await this.db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(schema.dmMessages)
      .where(and(...conditions));
    return row?.count ?? 0;
  }

  private async lastMessage(threadId: string) {
    const [m] = await this.db
      .select()
      .from(schema.dmMessages)
      .where(eq(schema.dmMessages.threadId, threadId))
      .orderBy(desc(schema.dmMessages.createdAt))
      .limit(1);
    return m ?? null;
  }

  private async publish(threadId: string, message: unknown, participantAccountIds: string[]) {
    const event: DomainEvent = {
      name: DOMAIN_EVENTS.DmMessageCreated,
      id: uuidv7(),
      occurredAt: new Date().toISOString(),
      payload: { threadId, message, participantAccountIds },
    };
    try {
      await this.bus.publish(event);
    } catch (err) {
      this.logger.warn(`DM publish failed (non-fatal): ${(err as Error).message}`);
    }
  }

  private clampLimit(limit?: number | string): number {
    const n = Number(limit ?? 40);
    if (Number.isNaN(n)) return 40;
    return Math.min(Math.max(Math.trunc(n), 1), 100);
  }
}
