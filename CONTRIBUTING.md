# Contributing

感谢参与 Social Platform 的开发！本文档说明本地开发、测试与提交流程。

## 前置要求

- Node ≥ 20（建议 22，见 `.nvmrc`）
- pnpm 9：`corepack enable && corepack prepare pnpm@9.15.0 --activate`
- Docker（本地基础设施 + 可选的应用容器化部署）

## 本地开发

```bash
pnpm install
cp .env.example .env          # 首次
pnpm infra:up                 # Postgres / Redis / MinIO / Meilisearch
set -a; . ./.env; set +a; pnpm db:migrate
pnpm dev                      # 前端 + 全部后端服务（热重载）
```

日常开发请使用 `pnpm dev`，不要用 `pnpm build` 跑前端（`apps/web` 生产构建有已知的 `/404` 预渲染问题，不影响 dev）。

## 提交前检查

CI 会在每个 PR 上运行以下命令，提交前建议在本地跑一遍：

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm format:check
```

后端包构建：`pnpm build`（`apps/web` 除外，见上）。

## 测试

- **单元测试**：Vitest，位于 `packages/types`、`packages/bus`、`services/identity`、`services/api`。
- **冒烟测试**：`scripts/smoke-*.mjs`（需要真实 Docker 基础设施，手动运行）。

```bash
pnpm test                     # turbo 并行跑各包的 vitest
node scripts/smoke-ci.mjs     # 最小端到端冒烟（需 identity + api 运行中）
pnpm smoke:ci                 # 同上
node scripts/smoke-profile.mjs  # 示例：个人主页端到端冒烟（需 seed-demo）
```

CI 在 `integration.yml` 工作流中自动跑 `smoke-ci`（Docker Postgres + Redis + 构建并启动 identity/api）。

新增业务逻辑时，优先给纯函数和 Service 层补单元测试（参考 `services/identity/src/auth/auth.service.test.ts` 中的 Drizzle stub 模式）。

## 分支与 PR

1. 从 `main` 切出功能分支。
2. 保持提交粒度清晰，commit message 用英文或中文均可，但应描述「做了什么、为什么」。
3. 开 PR 时填写模板中的测试说明。
4. 确保 CI 全绿后再请求 review。

## 安全相关配置

生产部署前请修改 `.env` 中的默认值：

| 变量 | 说明 |
|---|---|
| `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` | 认证密钥，禁止使用 example 默认值 |
| `CORS_ORIGINS` | 允许携带凭证的浏览器来源白名单（逗号分隔） |
| `REFRESH_COOKIE_SAMESITE` / `REFRESH_COOKIE_SECURE` | refresh token cookie 属性；web 与 identity 不同注册域时需设 `none`（要求 HTTPS） |
| `MEILI_MASTER_KEY` / `S3_SECRET_KEY` | 搜索与对象存储密钥 |

### 认证 Token 存储

- **Access token**（15 分钟）：仅保存在前端内存中，不持久化（不进 localStorage），刷新页面后通过 refresh cookie 静默重取。
- **Refresh token**（30 天）：由 `identity` 服务以 httpOnly cookie（`social_refresh`，path `/api/auth`）下发，浏览器 JS 完全无法读取，显著降低 XSS 场景下的长期会话泄露风险。

## 容器化部署（可选）

仅基础设施：

```bash
pnpm infra:up
```

基础设施 + 应用服务（identity / api / realtime）：

```bash
docker compose -f infra/docker-compose.yml -f infra/docker-compose.apps.yml up -d --build
```

Web 前端仍建议单独部署（如 Vercel），或本地 `pnpm dev` / `pnpm --filter @social/web start`。

## 架构参考

- [docs/adr/](docs/adr/) — 架构决策记录
- [AGENTS.md](AGENTS.md) — Cursor Cloud / 自动化环境注意事项
