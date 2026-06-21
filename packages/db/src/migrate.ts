import 'dotenv/config';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

/** Apply pending SQL migrations from ./drizzle. Run with `pnpm db:migrate`. */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required to run migrations');

  const sql = postgres(url, { max: 1 });
  const db = drizzle(sql);

  const migrationsFolder = path.resolve(__dirname, '../drizzle');
  console.log(`Applying migrations from ${migrationsFolder} ...`);
  await migrate(db, { migrationsFolder });
  console.log('Migrations applied.');

  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
