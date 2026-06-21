import { eq, schema } from '@social/db';
import type { DbClient } from '../db/db.module';

/** Accepts either the root client or a transaction — both expose `.select`. */
type Selector = Pick<DbClient, 'select'>;

/**
 * Map a (local person) actor to its owning account. Community actors have no
 * account and return null, so callers can safely skip notifying them.
 */
export async function accountIdForActor(db: Selector, actorId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: schema.accounts.id })
    .from(schema.accounts)
    .where(eq(schema.accounts.actorId, actorId))
    .limit(1);
  return row?.id ?? null;
}
