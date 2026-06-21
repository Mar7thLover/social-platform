# ADR 0001 — 联邦化就绪的数据模型

- 状态：Accepted
- 日期：2026-06-18

## Context

产品目标包含**联邦化 + 自托管**，但首个里程碑(MVP)是单实例。若先按中心化建模、后期再补联邦，几乎必然要做一次痛苦的数据迁移（ID 体系、寻址、签名、活动历史）。我们选择从第一天起就让核心模型"联邦化就绪"，同时保持单实例的开发简单度。

## Decision

- **统一 Actor 原语**：`actors` 表承载 person / community / service 三类身份，本地与远端通用。本地 Actor 也写入完整的 ActivityPub 寻址字段（`uri`/`inboxUrl`/`outboxUrl`/`followersUrl`…）。
- **全局 URI 寻址**：对内用 UUID 主键（应用层可用 UUIDv7 以获得时间有序性），对外暴露 `uri`。本地 Actor 的 `host` 写入实例域名，`@username@host` 句柄从注册起即稳定。
- **显式 Activity 日志**：`activities` 表显式记录 create/follow/like/announce… 即使单实例也写入，使 Phase 4 能直接生成 outbox 并投递，无需回溯重建历史。
- **密钥对前置**：注册即为 Actor 生成 RSA-2048 密钥对（HTTP Signatures 用），存 `publicKeyPem`/`privateKeyPem`。
- **可见性对齐 AP audience**：`visibility` 枚举 public/unlisted/followers/community/channel/direct，便于后期映射到 `to`/`cc`。
- **社区/频道扩展**：社区映射为 AP `Group`；`channels` 无 AP 原生对应，作为本地自定义扩展，后期以扩展属性联邦。

## Consequences

- ➕ Phase 4 接入 ActivityPub 不需要破坏性迁移。
- ➕ 句柄、URI、密钥从一开始稳定，避免用户标识变更。
- ➖ 单实例期存在"暂未使用"的字段与写入（如 activities、keypair），属可接受的前置成本。
- 关键实现：[`packages/db/src/schema`](../../packages/db/src/schema)、[`services/identity/src/federation/uris.ts`](../../services/identity/src/federation/uris.ts)、[`services/identity/src/crypto/keys.ts`](../../services/identity/src/crypto/keys.ts)。
