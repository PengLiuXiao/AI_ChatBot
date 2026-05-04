# API

所有需要用户身份的接口都通过 Cookie Session 鉴权。未登录时返回 `401` 和 `UNAUTHORIZED`。

## Auth

- `POST /api/auth/register`：注册用户。请求体包含 `email` 和 `password`。
- `POST /api/auth/login`：登录用户，成功后设置 Session Cookie。
- `POST /api/auth/logout`：删除当前 Session 并清空 Cookie。
- `GET /api/auth/session`：返回当前登录用户。

常见错误码：`INVALID_INPUT`、`EMAIL_EXISTS`、`INVALID_CREDENTIALS`、`UNAUTHORIZED`、`INTERNAL_SERVER_ERROR`。

## Models

- `GET /api/models`：返回当前环境变量已配置的模型列表。

模型目录包含 OpenAI、Anthropic、DeepSeek 和 Volcengine。未配置 Key 的供应商不会出现在返回结果里。

## Conversations

- `GET /api/conversations`：返回当前用户的会话列表，置顶会话优先，再按更新时间倒序。
- `POST /api/conversations`：创建会话。请求体包含 `title` 和 `modelId`。
- `GET /api/conversations/[id]`：返回会话详情、模型信息、源会话和按时间升序排列的消息。
- `PATCH /api/conversations/[id]`：更新会话标题或置顶状态。请求体可包含 `title` 或 `isPinned`。
- `DELETE /api/conversations/[id]`：删除目标会话及其子分支树。

常见错误码：`UNAUTHORIZED`、`INVALID_INPUT`、`NOT_FOUND`、`INTERNAL_SERVER_ERROR`。

## Branch

- `POST /api/conversations/[id]/branch`：基于源会话创建跨模型分支。请求体包含 `newModelId`。

接口会校验目标模型是否存在、是否已配置环境变量，以及源会话是否属于当前用户。成功后返回新会话和复制后的历史消息。

常见错误码：`UNAUTHORIZED`、`INVALID_INPUT`、`NOT_FOUND`、`MODEL_NOT_CONFIGURED`、`INTERNAL_SERVER_ERROR`。

## Messages

- `POST /api/conversations/[id]/messages`：向会话发送消息。请求体包含 `content`，可选 `parameters` 和 `stream`。

非流式请求返回 `201`，包含用户消息和助手消息。流式请求可通过 `stream: true` 或 `Accept: text/event-stream` 开启，返回 SSE 事件：

- `user_message`：用户消息已持久化。
- `assistant_delta`：助手回复增量。
- `assistant_done`：助手完整消息已持久化。
- `error`：模型调用失败。

常见错误码：`UNAUTHORIZED`、`INVALID_INPUT`、`NOT_FOUND`、`MODEL_NOT_CONFIGURED`、`MODEL_TIMEOUT`、`MODEL_UNAVAILABLE`、`INTERNAL_SERVER_ERROR`。
