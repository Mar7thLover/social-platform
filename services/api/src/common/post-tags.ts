import { and, eq, inArray, schema, sql } from '@social/db';
import { v7 as uuidv7 } from 'uuid';
import type { DbClient } from '../db/db.module';
import { parseHashtags } from './hashtags';

/** Accepts either the root client or a transaction. */
type Tx = Pick<DbClient, 'insert' | 'select' | 'update' | 'delete'>;

/**
 * Replace a post's hashtag associations to match `content`.
 * Decrements counters for removed tags, upserts new ones, increments counters.
 */
export async function syncPostHashtags(tx: Tx, postId: string, content: string): Promise<string[]> {
  const names = parseHashtags(content);

  const existing = await tx
    .select({
      id: schema.postTags.id,
      tagId: schema.postTags.tagId,
      name: schema.tags.name,
    })
    .from(schema.postTags)
    .innerJoin(schema.tags, eq(schema.tags.id, schema.postTags.tagId))
    .where(eq(schema.postTags.postId, postId));

  const existingByName = new Map(existing.map((e) => [e.name, e]));
  const desired = new Set(names);

  const toRemove = existing.filter((e) => !desired.has(e.name));
  if (toRemove.length > 0) {
    await tx.delete(schema.postTags).where(
      inArray(
        schema.postTags.id,
        toRemove.map((r) => r.id),
      ),
    );
    for (const r of toRemove) {
      await tx
        .update(schema.tags)
        .set({ postCount: sql`GREATEST(${schema.tags.postCount} - 1, 0)` })
        .where(eq(schema.tags.id, r.tagId));
    }
  }

  for (const name of names) {
    if (existingByName.has(name)) continue;

    let tagId: string;
    const [found] = await tx
      .select({ id: schema.tags.id })
      .from(schema.tags)
      .where(eq(schema.tags.name, name))
      .limit(1);
    if (found) {
      tagId = found.id;
    } else {
      tagId = uuidv7();
      await tx.insert(schema.tags).values({ id: tagId, name, postCount: 0 });
    }

    await tx.insert(schema.postTags).values({ id: uuidv7(), postId, tagId }).onConflictDoNothing();
    await tx
      .update(schema.tags)
      .set({ postCount: sql`${schema.tags.postCount} + 1` })
      .where(eq(schema.tags.id, tagId));
  }

  return names;
}

/** Load tag names for many posts (for serialization). */
export async function tagsForPosts(
  db: Pick<DbClient, 'select'>,
  postIds: string[],
): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  if (postIds.length === 0) return map;
  const rows = await db
    .select({
      postId: schema.postTags.postId,
      name: schema.tags.name,
    })
    .from(schema.postTags)
    .innerJoin(schema.tags, eq(schema.tags.id, schema.postTags.tagId))
    .where(inArray(schema.postTags.postId, postIds));
  for (const r of rows) {
    const list = map.get(r.postId) ?? [];
    list.push(r.name);
    map.set(r.postId, list);
  }
  return map;
}

/** Soft-delete cleanup: detach tags and decrement counters. */
export async function clearPostHashtags(tx: Tx, postId: string): Promise<void> {
  const existing = await tx
    .select({ id: schema.postTags.id, tagId: schema.postTags.tagId })
    .from(schema.postTags)
    .where(eq(schema.postTags.postId, postId));
  if (existing.length === 0) return;
  await tx.delete(schema.postTags).where(eq(schema.postTags.postId, postId));
  for (const r of existing) {
    await tx
      .update(schema.tags)
      .set({ postCount: sql`GREATEST(${schema.tags.postCount} - 1, 0)` })
      .where(and(eq(schema.tags.id, r.tagId)));
  }
}
