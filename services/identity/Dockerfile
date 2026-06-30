# syntax=docker/dockerfile:1
#
# Production image for @social/identity. Build from the repo root, e.g.:
#   docker build -f services/identity/Dockerfile -t social-identity .
#
# Follows the standard Turborepo + pnpm "prune" pattern: `turbo prune` extracts
# only this service and its workspace dependencies from the monorepo, so the
# final image doesn't carry every other service's source/deps.

FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app

FROM base AS pruner
COPY . .
RUN pnpm dlx turbo prune @social/identity --docker

# Install deps first from the pruned package.json-only subset so this layer
# stays cached across rebuilds that only change application source.
FROM base AS installer
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile

FROM base AS builder
COPY --from=installer /app .
COPY --from=pruner /app/out/full/ .
# `turbo prune` doesn't follow the loose `extends` path in tsconfig.json files.
COPY --from=pruner /app/tsconfig.base.json ./tsconfig.base.json
# Stale incremental caches from the host (or a prior layer) can make `tsc` skip
# emitting `dist/` even though the build "succeeds" — wipe them before compiling.
RUN find . -name '*.tsbuildinfo' -delete
RUN pnpm turbo run build --filter=@social/identity...

FROM node:22-alpine AS runner
RUN corepack enable && corepack prepare pnpm@9.15.0 --activate
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S app && adduser -S app -G app
COPY --from=builder /app .
USER app
EXPOSE 4001
CMD ["node", "services/identity/dist/main.js"]
