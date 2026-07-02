# Social Platform

> 联邦化、自托管的社交平台 —— 以 **Discord × Misskey** 为定位参考，但内核有别：
> 强调**加入的服务器（兴趣社区）+ 服务器特色频道**，主页仍是时间线帖子流，PC 端额外集成功能入口。
> 内容融合图片/媒体、Markdown 长文、视频（传统 + 短视频，计划中），并贯穿 AI 接口调用。

完整路线图见 [开发计划](docs/)；架构决策见 [docs/adr](docs/adr)。

---

## 当前状态：Phase 1 核心已打通 ✅（端到端验证）

- **Phase 0**：Monorepo、共享配置/类型、联邦化就绪 DB schema、docker-compose（postgres/redis/minio/meili 均 healthy）、ADR。
- **Phase 1（MVP：时间线 + 服务器/频道）**：
  - Identity 服务：注册/登录/会话 + RSA 密钥对 + 完整 AP URI。
  - api 服务（模块化单体）：**communities**（建社区/频道/成员/角色）、**content**（Markdown 发帖+清洗、回复、reaction、软删除）、**social**（关注/取关）、**timeline**（home/public/community/channel 流，分页）、**notifications**（关注/点赞/回复触发站内通知 + 未读计数 + 标记已读）。所有写操作落 `activities`（联邦就绪）。
  - Web：登录/注册 → 三栏应用（社区栏/频道侧栏/时间线/右栏）→ 撰写 Markdown 帖 → reaction，全部对接真实 API。
  - 已用真实 Docker Postgres 跑通端到端冒烟：`注册 → 建社区 → 建频道 → 发 Markdown 帖 → 主页可见 → reaction → 回复`，并在浏览器中验证完整 UI 流。
  - **通知**：关注/点赞/回复自动生成站内通知（事务内写入、排除自我通知、社区 actor 无账号自动跳过），Web 右栏铃铛显示未读红点 + 列表（30s 轮询、打开即标记已读）。已用真实 Postgres 跑通端到端冒烟（`scripts/smoke-notifications.mjs`）。
  - **实时 WebSocket**：新增 `@social/bus`（Redis pub/sub 事件总线）+ `services/realtime`（socket.io 网关）。api 在通知事务提交后发布 `notification.created` 到总线，realtime 网关经 JWT 鉴权后把事件推送给收件人（`account:<id>` 房间）。**前端铃铛已接入实时**（socket.io-client 订阅、去掉轮询、focus/重连兜底刷新）。端到端冒烟见 `scripts/smoke-realtime.mjs`。
  - **浅色/深色主题**：CSS 变量双主题 + 右栏切换按钮，localStorage 持久化、内联脚本防刷新闪烁，默认浅色。
  - **时间线实时增量**：api 发帖后发布 `post.created`，realtime 网关广播到 `community:<id>` 房间；前端共享单 socket（`SocketProvider`），浏览某社区时**新帖实时前插**（去重，仅顶层帖）。冒烟见 `scripts/smoke-realtime-post.mjs`。
  - **媒体上传**：api `POST /media`（multer 代理上传到 MinIO，图片类型/大小校验，写 `media_attachments`，返回公开 URL）；发帖带 `mediaIds` 关联，时间线/帖子序列化带出 `media`。前端撰写框可选图、缩略图预览+移除，帖子卡片渲染图片网格。冒烟见 `scripts/smoke-media.mjs`。
  - **Phase 2 实时聊天**：新增 `chat_messages` 表（迁移 `0001`）；api `POST/GET /channels/:id/messages`（成员校验、历史分页）；发消息发布 `chat.message`，realtime 网关广播到 `channel:<id>` 房间（`subscribe/unsubscribe:channel`）。**前端**：点 `chat` 类型频道进入独立聊天视图（历史加载 + 输入框 Enter 发送 + 共享 socket 实时收发 + 自动滚动），频道侧栏可点选/高亮，中间区按频道类型在「时间线 / 聊天」间切换。冒烟见 `scripts/smoke-chat.mjs`。
  - **个人主页**：api `GET /users/:username`（资料 + 是否已关注 + isSelf）、`GET /users/:username/posts`（其帖子流）。前端 `ProfileView`：头图 + 头像 + bio + 加入时间 + 关注/粉丝数 + 关注/取关按钮 + 帖子流；帖子作者头像/昵称、右栏自己头像均可点进主页。冒烟见 `scripts/smoke-profile.mjs`。
  - **设置页 + 资料编辑**：api `PATCH /users/me`（改 displayName/summary/avatarUrl/headerUrl，部分更新）。前端 `SettingsView`：昵称/简介编辑 + 头像/头图上传（复用媒体上传）+ 保存（保存后刷新登录态）；右栏齿轮进入。冒烟见 `scripts/smoke-profile-edit.mjs`。
  - **探索流 + 发帖可见性**：左栏「探索」入口展示全域公开时间线（`/timeline/public`）；撰写框可见性选择器（公开/不列出/仅关注者）→ `createPost` 带 `visibility`（沿用 AP 受众模型枚举）。
  - **私聊 DM**：新增 `dm_threads`（pairKey 唯一去重 1:1 会话）+ `dm_messages`（迁移 `0002`）；api `GET /dm`、`GET /dm/with/:actorId`（取或建会话）、`GET/POST /dm/:threadId/messages`；发消息发布 `dm.message`，realtime 推送到双方 `account:<id>` 房间。**前端** `DmView`（会话列表 ↔ 对话主从视图、实时收发、自动滚动）；主页「私信」按钮 + 右栏私信入口。冒烟见 `scripts/smoke-dm.mjs`。
  - **视觉系统升级**：Geist 字体、柔色画布 + 白卡分层 + 阴影、统一圆角；**头像支持上传图渲染**（原图直传不压缩）、主页头图/头像 Twitter 式叠放修复；单图按原比例显示。
  - **自定义表情反应**（Misskey 式）：后端 `reactions` 按 emoji 聚合，序列化 `reactions: [{emoji,count,me}]`，`react/unreact` 返回最新聚合；前端帖子显示反应芯片（点选切换、己选高亮）+ emoji 选择器。冒烟见 `scripts/smoke-reactions.mjs`。
  - **帖子详情 + 回复**：前端 `PostDetailView`（主帖 + 回复撰写框 + 回复列表）；点帖子内容/回复图标进入详情，回复经 `inReplyToId` 落库并实时插入、回复数联动。后端复用 `GET /posts/:id`、`/posts/:id/replies`。
  - **加入/退出社区状态**：`getCommunity` 按 viewer 回传 `joined`/`membershipStatus`；频道侧栏按钮在「加入 ↔ 已加入/退出」间切换并即时刷新。回复+加入冒烟见 `scripts/smoke-replies-join.mjs`。
  - **身份组 roles/权限**：角色 owner>admin>moderator>member（`ROLE_RANK`）。`getCommunity` 回传 `myRole`；`PATCH /communities/:slug/members/:actorId` 改成员角色（仅 admin+，受层级约束：不能动 owner/同级以上、不能授予 ≥ 自身角色）；**版主+可删本社区任何帖**（删帖扣的是作者计数）。前端 `MembersView`（成员列表 + 角色徽章，管理员可下拉改角色）+ 频道侧栏「成员」入口。冒烟见 `scripts/smoke-roles.mjs`。
  - **搜索（Meilisearch）**：`services/api` 接 Meili（ESM-only，CJS 服务内动态 `import()` 加载；api tsconfig 改 Node16 解析）。启动全量索引 `actors`/`posts`，写入时增量索引（发帖/资料更新/建社区），Meili 不可用时优雅降级。`GET /search?q=` 返回 `{actors,posts}`；前端右栏 `SearchBox`（防抖 + 下拉结果，点选导航到主页/社区/帖子详情）。冒烟见 `scripts/smoke-search.mjs`。
  - **主页增强**：`GET /users/:username/activity`（按天发帖数）+ `/posts?filter=media`（仅带媒体）。前端主页加 **帖子 / 媒体 / 关于** 标签页：媒体九宫格、关于页含 **GitHub 式活动热力图**（近 18 周）。冒烟见 `scripts/smoke-profile-tabs.mjs`。
  - **置顶帖 + 帖子菜单**：posts 加 `pinnedAt`（迁移 `0003`）；`POST/DELETE /posts/:id/pin`（作者）；`/posts?filter=pinned`，主页置顶区高亮展示（普通列表排除以免重复）。帖子卡片新增作者「⋯」菜单：**置顶/取消置顶 + 删除**（删除 UI 此前缺失）。冒烟见 `scripts/smoke-pinned.mjs`。
  - **图片尺寸提取**：上传时用 `image-size` 读出图片宽高存库；前端单图用 `aspect-ratio` 预留空间，**消除加载布局跳动**。
  - **自定义表情**：新增 `custom_emojis` 表（迁移 `0004`）；`GET /emojis`、`POST /emojis`（登录用户上传图片 + `:shortcode:`，复用 `MediaService.storeImage`）。前端 `EmojiProvider` 全局注册表，反应选择器含自定义表情、反应芯片渲染自定义表情图、设置页可上传管理。冒烟见 `scripts/smoke-emoji.mjs`。
  - **视频（v1 直链播放）**：媒体上传接受 `mp4/webm/mov`（≤64MB，`MediaService.storeImage` 按 MIME 分流 image/video）；撰写框可选视频、帖子卡片与主页媒体格用 `<video controls>` 播放（暂不转码，后续可加 HLS）。
  - **图片灯箱 + 消息历史回翻 + 创建社区弹窗**：portal 式 `Lightbox`（Esc/←/→ 键盘导航、多图切换），接入帖子单图/多图与主页头图；聊天/私信滚动到顶自动加载更早消息（`before` 游标 + 视口锚定），自动滚动仅在贴近底部时触发；创建社区从 `window.prompt` 换成带 slug 校验的模态表单。
  - **复合游标分页（架构）**：timeline/bookmarks/chat/dm/notifications 的 `before` 游标从纯 `createdAt` 升级为 `createdAt_id` 复合键（`services/api/src/common/cursor.ts`），`ORDER BY (createdAt, id) DESC` 消除同时间戳跳漏/重复；兼容旧的纯 ISO 游标。单测 `cursor.test.ts`。
  - **DM 未读数**：`dm_threads` 加 `a/b_last_read_at` 读水位（迁移 `0009`）；`GET /dm` 每会话带 `unreadCount`、`GET /dm/unread` 全局计数、`POST /dm/:id/read` 标记已读（仅参与者）。前端 `DmUnreadProvider` 全局徽章（socket `dm:message` 实时刷新），侧栏私信入口 + 会话列表双徽章，打开会话即清零。冒烟见 `scripts/smoke-dm-unread.mjs`。
  - **收藏（Bookmarks）**：复用已有 `bookmarks` 表，api `POST/DELETE /posts/:id/bookmark`（幂等）+ `GET /timeline/bookmarks`；`serializePost` 带 `bookmarked`，时间线/详情均按当前查看者计算。前端帖子「更多」菜单加**收藏/取消收藏**，左侧栏「我的收藏」入口 → `/bookmarks` 独立视图，与现有路由/选择态体系打通。

## 产品方向（融合 Twitter × Discord × Misskey）

浏览体验像 Twitter（推文瀑布为主入口），内核以「加入的服务器/社区」为主（Discord），个人主页与玩法参照 Misskey。规划中的大特性：

下一步：个人主页增强（自定义字段/标签页/活动热力图/置顶帖）、**身份组（roles/权限）**、自定义表情包/贴纸图床（命名 :shortcode: + 上传）、搜索（Meilisearch）、图片尺寸提取（零布局跳动）。
（已完成：通知、实时通知/时间线/聊天、浅色主题、媒体上传、Phase2 聊天、个人主页、设置/资料编辑、探索流/可见性、视觉系统升级、私聊 DM、自定义表情反应。）

## 仓库结构

```
apps/web            # Next.js 前端（PC 优先三栏布局，已接真实 API）
services/identity   # 账号/认证/社交图（NestJS，含 RSA 密钥对）
services/api        # 模块化单体：communities / content / social / timeline / notifications（NestJS）
services/realtime   # Realtime Gateway（NestJS + socket.io）：JWT 鉴权、按账号房间推送，订阅事件总线
packages/db         # Drizzle schema + 迁移 + 客户端（@social/db）
packages/types      # 共享领域枚举/类型（@social/types）
packages/bus        # Redis pub/sub 事件总线（@social/bus）：DomainEvent 发布/订阅
packages/config     # 共享 ESLint flat config + Tailwind preset（@social/config）
infra/              # docker-compose（postgres+pgvector / redis / minio / meilisearch）
scripts/            # 冒烟与示例数据脚本（smoke-notifications / smoke-realtime / seed-demo）
docs/adr/           # 架构决策记录
```

## 前置要求

- **Node ≥ 20**（建议 22，见 `.nvmrc`）
- **pnpm 9**：`corepack enable && corepack prepare pnpm@9.15.0 --activate`
- **Docker**（运行本地基础设施栈；可选但推荐）

## 快速开始

```bash
# 1. 安装依赖
pnpm install

# 2. 准备环境变量
cp .env.example .env

# 3. 起本地基础设施（postgres / redis / minio / meilisearch）
pnpm infra:up

# 4. 生成并应用数据库迁移
pnpm db:generate      # 由 schema 生成 SQL（已含初始迁移，可跳过）
pnpm db:migrate

# 5. 启动全部 dev 进程（前端 + 服务 + 包 watch）
pnpm dev
```

启动后：

- Web：http://localhost:3000
- Identity API：http://localhost:4001/api/health
- 业务 API（communities/content/timeline/notifications）：http://localhost:4002/api/health
- Realtime（WebSocket / socket.io）：http://localhost:4003/api/health
- MinIO 控制台：http://localhost:9001 ，Meilisearch：http://localhost:7700

## 常用脚本

| 命令 | 说明 |
|---|---|
| `pnpm dev` | 并行启动所有 `dev` 任务（turbo） |
| `pnpm build` | 构建所有包/应用 |
| `pnpm typecheck` | 全量类型检查 |
| `pnpm lint` / `pnpm format` | 代码检查 / 格式化 |
| `pnpm test` | 单元测试（Vitest） |
| `pnpm format:check` | Prettier 格式检查（CI 门禁） |
| `pnpm db:generate` / `db:migrate` / `db:studio` | Drizzle 迁移与可视化 |
| `pnpm infra:up` / `infra:down` / `infra:logs` | 基础设施栈 |

## 验证 / 冒烟测试

### 单元测试

```bash
pnpm test    # packages/types、packages/bus、services/identity、services/api
```

### 健康检查

各后端服务 `/api/health` 会探测真实依赖连通性（非硬编码 `ok`）：

| 服务 | 检查项 |
|---|---|
| identity | Postgres |
| api | Postgres + Redis |
| realtime | Redis |

依赖不可用时返回 **503** 及 `checks` 明细，便于编排器（K8s / compose）判断实例状态。

### 端到端冒烟

`identity` 服务可在无数据库时启动并响应健康检查（postgres.js 惰性连接）：

```bash
node services/identity/dist/main.js   # 设置 DATABASE_URL 后
curl http://localhost:4001/api/health
```

`scripts/smoke-*.mjs` 覆盖注册、发帖、通知、实时等完整链路，需 Docker 基础设施运行中。

完整的 Phase 1 验收链路（待实现）：
`注册 → 创建社区 → 建频道 → 发 Markdown 帖 → 主页时间线可见 → reaction → WebSocket 增量更新`

## 部署说明

- **前端**（Next.js）可部署 Vercel。
- **后端服务**（NestJS / WebSocket / 转码 / 联邦投递）为有状态/长连接负载，需**持久化容器 / K8s**，不走纯 Serverless。

### 自托管

**仅基础设施**（开发常用）：

```bash
pnpm infra:up
```

**基础设施 + 应用服务**（identity / api / realtime 容器化）：

```bash
docker compose -f infra/docker-compose.yml -f infra/docker-compose.apps.yml up -d --build
```

单独构建某个服务镜像（在仓库根目录执行）：

```bash
docker build -f services/identity/Dockerfile -t social-identity .
```

生产部署前请修改 `.env` 中的 `JWT_*_SECRET`、`CORS_ORIGINS`、`MEILI_MASTER_KEY` 等默认值。详见 [CONTRIBUTING.md](CONTRIBUTING.md)。

详见 [ADR 0002 — 技术栈](docs/adr/0002-tech-stack.md)。
