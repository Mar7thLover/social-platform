# ADR 0004 — 移除 API Gateway 骨架，推迟到有实际聚合需求时再建

- 状态：Accepted
- 日期：2026-06-30

## Context

`services/gateway` 自 ADR 0003 起就作为"BFF/网关"骨架存在，但全程只有一个写死的 `/api/health`（约 90 行代码），从未被 `apps/web` 调用——前端一直直连 `identity`/`api`/`realtime`。保留它意味着：

- 每次 CI（lint/typecheck/build）、每次新增的 Dockerfile/compose 维护都要多算一个服务，却没有任何功能价值。
- 容易让人误以为鉴权/限流/聚合已经在网关层统一处理，而实际逻辑分散在各服务里（CORS、限流、helmet、异常过滤器目前是在 identity/api/realtime 三个服务里分别实现的）。
- 真正把它做成可用的 BFF（反向代理鉴权、聚合多服务响应、统一限流）是一项独立、有一定改造面的工作，应在有明确聚合需求（例如多服务调用合并、跨域 cookie 统一收口）时再启动，而不是放一个常年不动的骨架。

## Decision

- 删除 `services/gateway` 目录，连带其 Dockerfile、CI/compose 引用。
- ADR 0003 的服务划分清单中 "API Gateway / BFF" 条目保留作为*未来候选边界*，但不再对应仓库里的实际代码；待真正需要时（见 Consequences）重新创建。
- 若后续需要"前后端同源"的能力（例如把 refresh token 收口到 httpOnly cookie，见 ADR 0004 之后的安全加固提交），优先评估用 `apps/web` 自身的 Next.js Route Handlers 做轻量代理，而不是默认复活这个 NestJS 骨架——除非聚合逻辑复杂到需要独立部署/扩缩容。

## Consequences

- ➕ 减少一个无功能价值的服务的 CI/Docker/lint 维护成本。
- ➕ 仓库结构更准确地反映"web 直连各域服务"的现状。
- ➖ 未来若团队决定走"统一网关"路线，需要重新搭建（预计可参考被删除前的 `services/identity`/`services/api` 的 main.ts 模式：helmet + CORS allow-list + 全局异常过滤器 + 限流，新增反向代理路由层）。
- 触发重新引入网关的信号：出现多个跨服务聚合接口需求、需要统一限流/鉴权入口、或前端需要与后端完全同源以简化 cookie 处理。
