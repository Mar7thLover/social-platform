import { schema } from '@social/db';
import type { ActivityType } from '@social/types';
import { v7 as uuidv7 } from 'uuid';
import type { DbClient } from '../db/db.module';
import { activityUri } from './uris';

/** Accepts either the root client or a transaction — both expose `.insert`. */
type Inserter = Pick<DbClient, 'insert'>;

export interface RecordActivityParams {
  type: ActivityType;
  actorId: string;
  objectType?: string;
  objectId?: string;
  objectUri?: string;
  targetUri?: string;
  payload?: unknown;
  published?: boolean;
}

/**
 * Append an explicit Activity row. Written for every state change even in
 * single-instance mode so the federation layer (Phase 4) can build the outbox.
 */
export async function recordActivity(
  db: Inserter,
  domain: string,
  params: RecordActivityParams,
): Promise<string> {
  const id = uuidv7();
  await db.insert(schema.activities).values({
    id,
    type: params.type,
    actorId: params.actorId,
    uri: activityUri(domain, id),
    objectType: params.objectType ?? null,
    objectId: params.objectId ?? null,
    objectUri: params.objectUri ?? null,
    targetUri: params.targetUri ?? null,
    payload: (params.payload as object) ?? null,
    published: params.published ?? false,
  });
  return id;
}
