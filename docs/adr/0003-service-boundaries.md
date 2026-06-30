# ADR 0003 — 服务划分（限界上下文）

- 状态：Accepted
- 日期：2026-06-18

## Context

团队倾向模块化/微服务，但项目早期一次性拆成十几个独立部署会拖慢迭代。需要在"清晰边界"与"低运维成本"之间取得平衡。

## Decision

按**限界上下文(bounded context)** 定义服务边界，起步以**模块化单体的清晰边界**部署，规模到位即独立成服务。各服务通过**领域事件**（`post.created`、`user.followed`、`member.joined`…，见 [`packages/types/src/events.ts`](../../packages/types/src/events.ts)）解耦。

上下文清单：

1. **API Gateway / BFF** — 入口、鉴权校验、路由、限流、聚合（未来候选边界，骨架已移除，见 [ADR 0004](0004-defer-api-gateway.md)）
2. **Identity & Accounts** — 用户、认证、资料、密钥对、社交图（[`services/identity`](../../services/identity)）
3. **Communities** — 社区、频道、成员、角色/权限
4. **Content / Posts** — 帖子、Markdown 文章、反应、回复、收藏
5. **Timeline / Feed** — 扇出、主页/社区/频道时间线、排序
6. **Realtime Gateway** — WebSocket、presence、实时聊天、推送
7. **Media** — 上传、存储、转码、变体、CDN 签名
8. **Federation** — ActivityPub inbox/outbox、投递、签名、远端缓存（Phase 4）
9. **Search & Discovery** — 索引、搜索、趋势、推荐
10. **AI** — 审核、摘要、嵌入、助手、推荐
11. **Notifications** — 站内、Web Push、邮件
12. **Moderation / Trust & Safety** — 举报、自动审核、管理后台

## Consequences

- ➕ 边界先于拆分确立，避免"分布式单体"。
- ➕ 事件名集中在 `@social/types`，跨服务契约单一来源。
- ➖ 模块化单体期需自律维护边界（不跨上下文直接查表），靠 review 与目录约束保证。
