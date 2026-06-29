import { and, eq, inArray, schema } from '@social/db';
import type { DbClient } from '../db/db.module';

/** Post ids bookmarked by this account among the given candidates. */
export async function bookmarkedPostIds(
  db: Pick<DbClient, 'select'>,
  accountId: string,
  postIds: string[],
): Promise<Set<string>> {
  if (!accountId || postIds.length === 0) return new Set();
  const rows = await db
    .select({ postId: schema.bookmarks.postId })
    .from(schema.bookmarks)
    .where(
      and(
        eq(schema.bookmarks.accountId, accountId),
        inArray(schema.bookmarks.postId, postIds),
      ),
    );
  return new Set(rows.map((r) => r.postId));
}

/** Sets `bookmarked` on each item (and nested repostOf) from the viewer's bookmarks. */
export async function hydrateBookmarks(
  db: Pick<DbClient, 'select'>,
  items: Array<{ id: string; bookmarked?: boolean; repostOf?: unknown }>,
  accountId?: string,
): Promise<void> {
  if (!accountId || items.length === 0) return;
  const subjectIds = [
    ...new Set(
      items.flatMap((i) => {
        const nested = i.repostOf as { id?: string } | null | undefined;
        return [i.id, nested?.id].filter((id): id is string => !!id);
      }),
    ),
  ];
  const bookmarked = await bookmarkedPostIds(db, accountId, subjectIds);
  for (const item of items) {
    const nested = item.repostOf as { id: string; bookmarked?: boolean } | null | undefined;
    if (nested?.id) nested.bookmarked = bookmarked.has(nested.id);
    else item.bookmarked = bookmarked.has(item.id);
  }
}