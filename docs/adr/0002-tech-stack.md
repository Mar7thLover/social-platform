# ADR 0002 — 技术栈选型

- 状态：Accepted
- 日期：2026-06-18

## Context

应用包含实时聊天(WebSocket)、视频转码、联邦投递队列等**有状态/长连接/CPU 密集**负载，团队倾向模块化/微服务，PC 优先且全平台可用。需要一套既能快速起步、又能随规模演进的选型。

## Decision

| 层 | 选型 | 理由 |
|---|---|---|
| Monorepo | Turborepo + pnpm workspaces | 任务编排、增量构建、包复用 |
| 前端 | Next.js (App Router) + React + TypeScript | SSR/RSC、生态、可上 Vercel |
| 样式 | TailwindCSS + shadcn/ui（CSS 变量 token） | PC 优先多栏 + 主题化 |
| 后端主语言 | TypeScript + NestJS | DI、模块化、内置 microservice 传输，契合团队 |
| 数据库 | PostgreSQL + **Drizzle ORM**（`casing: snake_case`） | 关系图 + JSONB，SQL 控制力利于规模 |
| 缓存/实时 | Redis | 缓存、会话、限流、presence、pub/sub 扇出 |
| 对象存储 | S3 兼容（MinIO 自托管 / R2 云） | 媒体存储 |
| 搜索 | Meilisearch | 自托管友好 |
| 向量 | pgvector | AI 嵌入/语义搜索（Phase 5） |
| 队列 | BullMQ（起步）→ NATS（事件骨架） | 渐进演进 |
| 认证 | 自建 Identity：bcrypt 口令 + JWT(access) + 刷新会话；后续 WebAuthn/OAuth | 控制力 + 联邦密钥同源 |
| AI | Vercel AI Gateway + AI SDK | provider 无关路由、可观测 |

## 部署现实

- **前端 Next.js** 可部署 Vercel。
- **后端服务**（NestJS、WebSocket Gateway、转码 worker、联邦投递）需**持久化容器/K8s**，不走纯 Serverless。自托管以 `infra/docker-compose.yml` 一键起栈。

## Consequences

- ➕ 单一主语言(TS)降低团队认知负担；热点（实时扇出/转码）后续可用 Go/Rust 替换。
- ➕ Drizzle 的 `snake_case` 映射让 schema 保持 camelCase 而 DB 列规范。
- ➖ 混合部署（Vercel 前端 + 容器后端）增加运维面，已在 ADR 与 README 说明。
