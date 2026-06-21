// Spins up a real (embedded) PostgreSQL for local verification when Docker is
// not available. Downloads a Postgres binary on first run. Keep running in the
// background; stop with Ctrl-C / SIGTERM.
import { existsSync } from 'node:fs';
import EmbeddedPostgres from 'embedded-postgres';

const dir = './infra/data/embedded-pg';
const fresh = !existsSync(dir);

const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'social',
  password: 'social',
  port: 5432,
  persistent: true,
});

if (fresh) {
  console.log('Initialising embedded postgres cluster...');
  await pg.initialise();
}

await pg.start();
try {
  await pg.createDatabase('social');
  console.log('Created database "social".');
} catch {
  console.log('Database "social" already exists.');
}

console.log('Embedded Postgres ready on postgres://social:social@localhost:5432/social');

const shutdown = async () => {
  console.log('Stopping embedded postgres...');
  try {
    await pg.stop();
  } catch {
    /* ignore */
  }
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Keep the process alive.
await new Promise(() => {});
