# Architecture

AI ChatBot 是基于 Next.js App Router 的 Web 端聊天工作台，当前使用 Prisma + SQLite 做本地持久化。应用主入口会根据 Cookie Session 将用户导向 `/login` 或 `/workspace`。

## 主要分层

- `src/app`：页面和 API Routes。页面负责登录、注册和工作区渲染；API Routes 负责认证、模型目录、会话、分支和消息发送。
- `src/components`：纯 UI 组件。工作区视觉结构、历史会话、参数面板和聊天展示放在这里。
- `src/domain`：领域逻辑。会话分支标题、分支复制规则、消息发送和流式消息发送都在这里收口。
- `src/modules/workspace`：工作区前端数据层。负责 API 请求、SSE 解析、错误映射和 branch state 组装。
- `src/modules/model`：模型目录和模型配置检测。模型是否可用由环境变量决定。
- `src/modules/gateway`：外部模型供应商层。provider 文件负责模型归属判断，HTTP Gateway 负责真正的请求拼装和响应解析。
- `src/lib`：数据库、参数合并、认证和 Session 工具。
- `prisma/schema.prisma`：SQLite 数据模型，包含用户、Session、模型信息、会话、消息和模型请求日志。

## 数据流

工作区加载时，客户端先请求 `/api/models` 获取可用模型，再请求 `/api/conversations` 和每个会话详情，组装出按“置顶 / 最近”分组的扁平历史列表。

发送消息时，数据流为：

```text
Workspace UI -> /api/conversations/[id]/messages -> sendMessage/sendMessageStream -> HttpSendMessageGateway -> provider API
```

非流式发送会一次性持久化用户消息、助手消息和请求日志。流式发送会先持久化并返回用户消息，再通过 SSE 推送助手增量，最后持久化完整助手消息和请求日志。

## 会话与分支

每个 `Conversation` 归属于一个用户和一个模型。跨模型分支会创建新的 `Conversation`，设置 `sourceConversationId` 指向源会话，并复制源会话已有消息。历史面板扁平展示所有会话，分支来源通过独立图标和 Tooltip 解释。

删除会话时，API 会删除目标会话及其子分支树。重命名和置顶通过同一个会话详情 route 的 `PATCH` 完成。

## 模型配置

模型目录定义在 `src/modules/model/catalog.ts`。当前内置模型只保留：

- Agnes 2.0 Flash：`agnes:agnes-2.0-flash`

应用通过 OpenAI-compatible 请求接入 Agnes APIHub。配置 `AGNES_API_KEY` 后，工作区才有可用模型用于实际聊天；`AGNES_BASE_URL` 可选，默认值是 `https://apihub.agnes-ai.com/v1`。
