import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, gte, schema, sql } from '@social/db';
import { v7 as uuidv7 } from 'uuid';
import { DB, type DbClient } from '../db/db.module';

export interface CheckInStatus {
  checkedToday: boolean;
  streak: number;
  total: number;
  /** Recent check-in days (UTC, YYYY-MM-DD) for rendering a weekly calendar. */
  days: string[];
}

/** UTC day string (YYYY-MM-DD) offset by `delta` days from today. */
function dayStr(delta = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}

/** Consecutive days ending today, or yesterday if today isn't checked in yet. */
function streakFrom(days: Set<string>): number {
  let offset = days.has(dayStr(0)) ? 0 : days.has(dayStr(-1)) ? -1 : null;
  if (offset === null) return 0;
  let n = 0;
  while (days.has(dayStr(offset))) {
    n += 1;
    offset -= 1;
  }
  return n;
}

@Injectable()
export class CheckInService {
  constructor(@Inject(DB) private readonly db: DbClient) {}

  async status(actorId: string): Promise<CheckInStatus> {
    // Recent rows cover the streak + weekly calendar; total is counted separately.
    const recent = await this.db
      .select({ day: schema.checkIns.day })
      .from(schema.checkIns)
      .where(
        and(eq(schema.checkIns.actorId, actorId), gte(schema.checkIns.day, dayStr(-60))),
      )
      .orderBy(desc(schema.checkIns.day));
    const days = recent.map((r) => r.day);

    const [{ count } = { count: 0 }] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(schema.checkIns)
      .where(eq(schema.checkIns.actorId, actorId));

    const set = new Set(days);
    return { checkedToday: set.has(dayStr(0)), streak: streakFrom(set), total: count, days };
  }

  async checkIn(actorId: string): Promise<CheckInStatus> {
    await this.db
      .insert(schema.checkIns)
      .values({ id: uuidv7(), actorId, day: dayStr(0) })
      .onConflictDoNothing();
    return this.status(actorId);
  }
}
