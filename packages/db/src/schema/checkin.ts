import { date, pgTable, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { actors } from './actors';
import { createdAt, pk } from './_helpers';

/** One row per actor per (UTC) day they checked in. Streak/total are derived. */
export const checkIns = pgTable(
  'check_ins',
  {
    id: pk(),
    actorId: uuid()
      .notNull()
      .references(() => actors.id, { onDelete: 'cascade' }),
    day: date().notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('check_ins_actor_day_uniq').on(t.actorId, t.day)],
);
