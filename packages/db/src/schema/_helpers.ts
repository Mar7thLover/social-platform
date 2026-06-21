import { timestamp, uuid } from 'drizzle-orm/pg-core';

/**
 * Primary key. Defaults to gen_random_uuid() (Postgres 13+ core). The app layer
 * may override with a UUIDv7 for time-sortable ids — both are valid uuids.
 */
export const pk = () => uuid().primaryKey().defaultRandom();

export const createdAt = () => timestamp({ withTimezone: true }).defaultNow().notNull();

export const updatedAt = () =>
  timestamp({ withTimezone: true })
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date());
