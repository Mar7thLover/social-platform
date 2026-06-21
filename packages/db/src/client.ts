import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

export type Schema = typeof schema;

/**
 * Create a Drizzle client backed by postgres.js. `casing: 'snake_case'` maps our
 * camelCase column keys to snake_case columns, so schema definitions stay clean.
 */
export function createDb(connectionString: string, options?: { max?: number }) {
  const sql = postgres(connectionString, { max: options?.max ?? 10 });
  const db = drizzle(sql, { schema, casing: 'snake_case' });
  return { db, sql };
}

export type DbClient = ReturnType<typeof createDb>['db'];
