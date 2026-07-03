当前已实现能力：
- 账号注册、登录、退出和 Cookie Session。
- 按环境变量过滤可用模型，支持 OpenAI、Anthropic、DeepSeek、Volcengine。
- 会话创建、查看、重命名、置顶和删除。
- 基于历史消息创建跨模型分支。
- 消息参数快照、SSE 流式回复和基础 Markdown 展示。

## 仓库结构

- `src/`：应用主代码，包含页面、API、UI 组件、领域逻辑和模型网关。
- `prisma/`：数据库 schema 和本地开发用 SQLite 数据。
- `tests/`：项目正式测试代码，包含 unit、integration 和 e2e。
- `docs/`：架构、API、测试说明和产品事实源。

## 环境要求

- Node.js 20+
- npm 10+

## 环境变量

在项目根目录创建 `.env.local`：

```bash
DATABASE_URL="file:./dev.db"
OPENAI_API_KEY="<your-openai-key>"
ANTHROPIC_API_KEY="<your-anthropic-key>"
DEEPSEEK_API_KEY="<your-deepseek-key>"
VOLCENGINE_API_KEY="<your-volcengine-key>"
VOLCENGINE_EP_ID="<your-doubao-endpoint-id>"
```

说明：
- `DATABASE_URL` 必填。
- SQLite 的 `file:` 相对路径会按 `prisma/schema.prisma` 所在目录解析，也就是 `prisma/`。
- 推荐使用 `file:./dev.db`，最终会稳定落到 `prisma/dev.db`。
- 旧配置 `file:./prisma/dev.db` 仍然兼容，但会解析到 `prisma/prisma/dev.db`；如果你已经在用这份库，应用会继续读到同一份数据。
- 至少需要配置一家模型供应商的 Key 和对应端点才能实际聊天。
- 模型列表会按环境变量过滤；未配置 Key 的供应商不会出现在工作区里。

## 本地开发启动

```bash
npm install
npx prisma generate
DATABASE_URL="file:./dev.db" npx prisma db push
npm run dev
```

启动后访问 `http://localhost:3000`。

本地开发前需要先创建 `.env.local`，并至少配置 `DATABASE_URL` 和一家模型供应商的 Key。

## 服务器部署

通用 Node.js 服务器部署流程：

```bash
npm install
npx prisma generate
DATABASE_URL="<production-db-url>" npx prisma db push
npm run build
npm run start
```

服务器需要安装 Node.js 20+ 和 npm 10+。生产环境变量建议通过服务器环境变量或 `.env.production` 配置，至少包含 `DATABASE_URL` 和一家模型供应商的 Key。

当前项目默认使用 SQLite。单机小规模部署可以继续使用 SQLite；多实例部署、容器滚动发布、无持久磁盘平台不建议直接使用本地 SQLite 文件。

## 常用命令

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
npm run typecheck
npm run test
npm run test:watch
npm run test:e2e
npm run verify
```

`npm run start` 需要先执行 `npm run build`。

`npm run verify` 会依次执行 lint、typecheck 和 Vitest，适合作为常规改动交付前检查。涉及登录、工作区、导航、流式回复或分支会话的改动，再额外执行 `npm run test:e2e`。

开发态继续使用默认的 `.next`，生产构建会把产物写入 `.next/build`。
这样可以在 `npm run dev` 运行时安全执行 `npm run build`，避免两者互相覆盖产物。

本地手工访问和 E2E 均兼容 `http://localhost:3000` 与 `http://127.0.0.1:3000`。
Playwright 会显式使用 `127.0.0.1:3000` 启动并访问开发服务。

## Prisma

```bash
# 生成客户端
npx prisma generate

# 推送 schema 到 SQLite（本地开发）
DATABASE_URL="file:./dev.db" npx prisma db push
```

## 当前测试范围

- Unit：参数合并、数据库 URL 规范化、模型网关路由、HTTP Gateway、分支标题和消息发送领域服务。
- Integration：认证、模型目录、会话、分支、消息发送、错误映射和 Prisma 数据访问。
- UI：登录注册表单、首页跳转、工作区加载、历史会话操作、参数面板、流式回复状态和基础 Markdown 展示。
- E2E：注册、登录、分支优先工作区、历史会话置顶/重命名/删除和退出登录。

## 文档入口

- `CLAUDE.md`：Agent 和贡献者作业规则；`AGENTS.md` 是指向它的软链接。
- `docs/product.md`：产品现状、路线图和关键业务规则。
- `docs/architecture.md`：系统分层、数据流和模型配置。
- `docs/api.md`：API 契约和错误码。
- `docs/testing.md`：测试范围、命令和 E2E 运行方式。
