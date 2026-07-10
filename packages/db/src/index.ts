export * from './client';
export * as schema from './schema';

// Commonly-needed drizzle types for building dynamic queries in services.
export type { AnyColumn, SQL, SQLWrapper } from 'drizzle-orm';

// Re-export drizzle-orm query helpers so consumers import from one place.
export {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  ilike,
  inArray,
  isNull,
  isNotNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from 'drizzle-orm';
