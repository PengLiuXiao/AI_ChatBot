# AI ChatBot (Branch-first Studio MVP)

面向小团队个人成员的 Web 端 AI 聊天助手 MVP。
核心能力：多模型统一入口、会话分支、历史持久化、Prompt Tuning 抽屉。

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

## 常用命令

```bash
npm install
npm run dev
npm run build
npm run start
npm run test
npm run test:watch
npm run test:e2e
```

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

- 领域层：参数合并、分支规则、消息发送链路
- API：认证、模型目录、消息发送、分支、错误映射
- UI：Prompt Tuning 抽屉默认隐藏与展开行为
