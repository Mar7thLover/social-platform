import { and, eq, lt, or, type AnyColumn, type SQL, type SQLWrapper } from '@social/db';

/**
 * Composite keyset cursor: `<createdAt ISO>_<row id>`.
 *
 * A timestamp-only cursor skips or duplicates rows when several share the same
 * createdAt (bulk inserts, imports, fast clients). Tie-breaking on the UUIDv7
 * id (time-sortable, so its order agrees with createdAt) makes pagination
 * exact. Bare ISO cursors from older clients still parse — they just fall back
 * to the timestamp-only behavior for that one page.
 */
export function encodeCursor(createdAt: Date, id: string): string {
  return `${createdAt.toISOString()}_${id}`;
}

export function parseCursor(raw?: string): { createdAt: Date; id: string | null } | null {
  if (!raw) return null;
  const sep = raw.indexOf('_');
  const isoPart = sep === -1 ? raw : raw.slice(0, sep);
  const idPart = sep === -1 ? null : raw.slice(sep + 1);
  const createdAt = new Date(isoPart);
  if (Number.isNaN(createdAt.getTime())) return null;
  return { createdAt, id: idPart || null };
}

/** `(createdAt, id) < cursor` as SQL, matching `ORDER BY createdAt DESC, id DESC`. */
export function beforeCursor(
  createdAtCol: AnyColumn & SQLWrapper,
  idCol: AnyColumn & SQLWrapper,
  raw?: string,
): SQL | null {
  const cursor = parseCursor(raw);
  if (!cursor) return null;
  if (!cursor.id) return lt(createdAtCol, cursor.createdAt);
  return or(
    lt(createdAtCol, cursor.createdAt),
    and(eq(createdAtCol, cursor.createdAt), lt(idCol, cursor.id)),
  )!;
}
