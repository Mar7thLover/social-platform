# AGENTS.md

## Cursor Cloud specific instructions

This is a **pnpm 9 + Turborepo monorepo** (TypeScript) for a federated social platform. Standard commands and the canonical startup sequence are documented in `README.md` (the "快速开始" / Quick Start section) and root `package.json` scripts. The notes below capture only non-obvious caveats discovered while setting up the cloud environment.

### Services (for reference)

- `apps/web` — Next.js frontend, port **3000** (`pnpm dev` runs `next dev`).
- `services/identity` — auth/accounts/social graph (NestJS), port **4001**.
- `services/api` — modular monolith (communities/content/timeline/notifications/chat/dm/media/search), port **4002**.
- `services/realtime` — socket.io gateway, port **4003** (needed for live updates).
- Infra (Docker): Postgres+pgvector (5432), Redis (6379), MinIO (9000/9001), Meilisearch (7700). Meilisearch is optional (search degrades gracefully); the others are required for full E2E.

Health checks: `curl http://localhost:400{1,2,3}/api/health`. Web: `http://localhost:3000`.

Note: `services/gateway` (a BFF skeleton) was removed — see ADR 0004 (`docs/adr/0004-defer-api-gateway.md`). The web app talks directly to identity/api/realtime.

### Startup sequence (each session)

1. **Docker daemon is not managed by systemd** in this VM. If `docker ps` fails, start it manually and relax the socket perms:
   ```bash
   sudo dockerd > /tmp/dockerd.log 2>&1 &
   sleep 5 && sudo chmod 666 /var/run/docker.sock
   ```
   Docker is configured with the `fuse-overlayfs` storage driver and `containerd-snapshotter` disabled (see `/etc/docker/daemon.json`) — required for Docker 29 to work in this VM.
2. `cp .env.example .env` (only if `.env` is missing — it is gitignored). Defaults work for local dev.
3. `pnpm infra:up` — starts the Docker infra stack. Wait for all containers `(healthy)`.
4. **Run migrations with the env loaded.** `pnpm db:migrate` does **not** auto-load the repo-root `.env` (its `dotenv/config` reads the cwd, which is `packages/db`). Run it with `DATABASE_URL` exported:
   ```bash
   set -a; . ./.env; set +a; pnpm db:migrate
   ```
5. `pnpm dev` — starts all apps/services in parallel via Turborepo. Keep it running in a persistent (tmux) session.

### Gotchas

- **Use dev mode, not the web production build.** `pnpm build` builds all backend packages fine; `apps/web` forces `NODE_ENV=production` during `next build` (the build script sets this explicitly) so turbo/dev shells that export `NODE_ENV=development` do not break prerender. If you still hit `<Html> should not be imported outside of pages/_document`, check that `apps/web` `build` script includes `NODE_ENV=production`.
- `pnpm lint` and `pnpm typecheck` pass across all 11 packages.
- The NestJS services load env from `../../.env` (repo root), so the root `.env` is the single source of truth for both infra and services.
