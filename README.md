# AI ChatBot (Branch-first Studio MVP)

面向小团队个人成员的 Web 端 AI 聊天助手 MVP。
核心能力：多模型统一入口、会话分支、历史持久化、Prompt Tuning 抽屉。

## 环境要求

- Node.js 20+
- npm 10+

## 环境变量

在项目根目录创建 `.env.local`：

```bash
DATABASE_URL="file:./prisma/dev.db"
OPENAI_API_KEY="<your-openai-key>"
ANTHROPIC_API_KEY="<your-anthropic-key>"
```

说明：
- `DATABASE_URL` 必填。
- `OPENAI_API_KEY` 与 `ANTHROPIC_API_KEY` 在接入真实供应商调用时必填。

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

## Prisma

```bash
# 生成客户端
npx prisma generate

# 推送 schema 到 SQLite（本地开发）
DATABASE_URL="file:./prisma/dev.db" npx prisma db push
```

## 当前测试范围

- 领域层：参数合并、分支规则、消息发送链路
- API：认证、模型目录、消息发送、分支、错误映射
- UI：Prompt Tuning 抽屉默认隐藏与展开行为
