# AI Chat PRD

## 需求变更记录

| 变更日期 | 版本 | 变更内容 |
| --- | --- | --- |
| 2026-04-15 | v0.1 | 确认产品方向为面向小团队成员的 Web 端 AI 聊天助手，支持多家模型供应商统一接入、个人独立会话、历史记录与高级参数控制。 |
| 2026-04-15 | v0.2 | 确认关键业务规则：用户在任意已有对话中切换模型时，不在原会话内直接切换，而是复制上下文并开启一个新的对话窗口。 |
| 2026-04-15 | v0.3 | 完成 MVP 原型评审，正式选定 **原型 2：Branch-first Studio** 作为确认版交互方案。 |
| 2026-04-15 | v0.4 | 调整原型 2 交互：参数面板默认隐藏，点击按钮 **Prompt Tuning** 时从页面右侧弹出；弹出后的布局与原型 2 现有右栏面板一致。 |

## 1. 核心目标 (Mission)

打造一个让用户能在同一工作台中快速切换主流大模型，并以“分支会话”的方式保留完整上下文和思考路径的高可控 AI 聊天产品。

## 2. 用户画像 (Persona)

### 目标用户

- 小团队中的个人成员，如产品经理、运营、市场、研究人员、开发者
- 用户以“个人工作台”方式使用产品，而不是团队协作空间

### 核心痛点

- 不同大模型分散在不同平台，切换成本高
- 想基于同一上下文尝试不同模型，但不希望破坏原始对话链路
- 现有聊天产品通常强调“连续对话”，不强调“分支比较”
- 高级用户希望控制输出参数，但不想界面沦为开发者控制台

## 3. V1: 最小可行产品 (MVP)

- 邮箱注册、登录、登出
- 个人独立会话体系
- 会话列表与聊天主界面
- 单会话固定单模型
- 多模型目录，统一入口切换模型
- 在已有对话中切换模型时，自动复制当前历史并新建分支会话
- 原会话保持不变
- 新会话标题默认采用“原标题 + 模型名”
- 文本输入、文本输出
- 高级参数面板默认隐藏
- 点击按钮 **Prompt Tuning** 时，从页面右侧弹出参数面板
- 可调基础参数：
  - `systemPrompt`
  - `temperature`
  - `topP`
  - `maxTokens`
- 历史会话持久化
- 统一模型网关
- 模型请求日志
- 基础错误提示和状态反馈

## 4. V2 及以后版本 (Future Releases)

- 自由多开比较：同一问题并排请求多个模型
- 会话分支树可视化
- 多模态输入，支持图片上传
- 文件上传与解析
- Prompt 模板与预设模式
- 会话搜索、标签、归档
- 管理员配置默认模型与参数
- 成本统计与模型调用分析
- 团队工作区与共享会话
- 用户自带 API Key

## 5. 关键业务逻辑 (Business Rules)

- 每个用户只能访问自己的会话、消息和分支
- 每个会话从创建起绑定一个固定模型，不允许在原会话内直接更换模型
- 当用户在已有会话中切换模型时，系统必须复制当前会话历史并创建一个新的分支会话
- 原会话消息、模型和上下文保持不变，原会话仍可继续使用
- 新分支会话必须保留 `sourceConversationId`，用于记录来源关系
- 新分支会话标题默认采用“原标题 + 模型名”
- 用户消息写入后，再调用模型生成助手回复
- 每次助手回复必须保存本次请求使用的参数快照
- 若用户未自定义参数，则使用该模型的默认参数
- 模型调用统一由服务端代发，前端不暴露供应商密钥
- 模型不可用、超时或限流时，前端必须显示明确错误
- MVP 阶段仅支持纯文本输入，不处理图片、附件或文档

## 6. 数据契约 (Data Contract)

### User

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 用户唯一标识 |
| `email` | `string` | 登录邮箱 |
| `passwordHash` | `string` | 经过加密后的密码 |
| `createdAt` | `string` | 创建时间 |
| `lastLoginAt` | `string \| null` | 最近登录时间 |

### Session

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 会话 ID |
| `userId` | `string` | 所属用户 |
| `token` | `string` | Session Token |
| `createdAt` | `string` | 创建时间 |

### ModelInfo

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 模型唯一标识 |
| `providerId` | `string` | 供应商标识 |
| `providerName` | `string` | 供应商名称 |
| `modelKey` | `string` | 供应商真实模型 key |
| `displayName` | `string` | 展示名称 |
| `shortName` | `string` | 用于标题展示的短名称 |
| `description` | `string` | 模型描述 |
| `defaultParameters` | `ParameterSnapshot` | 默认参数 |

### Conversation

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 会话唯一标识 |
| `userId` | `string` | 所属用户 |
| `title` | `string` | 会话标题 |
| `modelId` | `string` | 当前会话绑定模型 |
| `sourceConversationId` | `string \| null` | 来源会话 ID |
| `createdAt` | `string` | 创建时间 |
| `updatedAt` | `string` | 最近更新时间 |

### Message

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 消息 ID |
| `conversationId` | `string` | 所属会话 |
| `role` | `system \| user \| assistant` | 消息角色 |
| `content` | `string` | 文本内容 |
| `modelId` | `string` | 该消息所属模型 |
| `status` | `complete \| error` | 消息状态 |
| `createdAt` | `string` | 创建时间 |
| `parameterSnapshot` | `ParameterSnapshot \| null` | 助手回复时保存的参数快照 |

### ParameterSnapshot

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `systemPrompt` | `string` | 系统提示词 |
| `temperature` | `number` | 创造性参数 |
| `topP` | `number` | 采样概率上限 |
| `maxTokens` | `number` | 最大输出长度 |

### ModelRequestLog

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 请求日志 ID |
| `userId` | `string` | 用户 ID |
| `conversationId` | `string` | 会话 ID |
| `modelId` | `string` | 模型 ID |
| `providerId` | `string` | 供应商 ID |
| `requestStatus` | `success \| error` | 请求状态 |
| `latencyMs` | `number` | 请求耗时 |
| `errorCode` | `string \| null` | 错误码 |
| `createdAt` | `string` | 创建时间 |

## 7. MVP 原型设计与确认

### 7.1 已选定原型

正式选定：**原型 2：Branch-first Studio**

默认状态：

```text
+-----------------------------------------------------------------------------------------------+
| AI Chat / Branch Studio                                                       [User] [Logout]|
+-------------------------+-----------------------------------------------------+-----------------+
| Thread Map              | Active Branch                                       | Prompt Tuning   |
|-------------------------|-----------------------------------------------------|-----------------|
| [+ New Root Thread]     | Root: 市场进入策略                                  | |
|                         | Branch: Claude Sonnet                               |                 |
| 市场进入策略            |                                                     |                 |
| ├─ GPT-4.1              | Assistant                                           |                 |
| ├─ Claude Sonnet   *    | --------------------------------------------------  |                 |
| └─ Claude Haiku         | 这条分支保留了原始上下文，但由 Claude 继续推演...  |                 |
|                         |                                                     |                 |
| 定价方案                | You                                                 |                 |
| └─ GPT-4.1              | --------------------------------------------------  |                 |
|                         | 给我一个更激进的市场切入版本                        |                 |
|                         |                                                     |                 |
|                         | [ 输入框........................................ ]  |                 |
|                         |                                      [ Send ]      |                 |
+-------------------------+-----------------------------------------------------+-----------------+
```

点击 **Prompt Tuning** 后，从页面右侧弹出侧边面板，页面进入展开状态：

```text
+--------------------------------------------------------------------------------------------------+
| AI Chat / Branch Studio                                                          [User] [Logout]|
+-------------------------+--------------------------------------------------------+----------------+
| Thread Map              | Active Branch                                          | Prompt Tuning  |
|-------------------------|--------------------------------------------------------|----------------|
| [+ New Root Thread]     | Root: 市场进入策略                                     | Active Model   |
|                         | Branch: Claude Sonnet                                  | [Claude     v] |
| 市场进入策略            |                                                        |                |
| ├─ GPT-4.1              | Assistant                                              | System Prompt  |
| ├─ Claude Sonnet   *    | ----------------------------------------------------   | [............ ]|
| └─ Claude Haiku         | 这条分支保留了原始上下文，但由 Claude 继续推演...     |                |
|                         |                                                        | Temp   [0.60 ] |
| 定价方案                | You                                                    | Top P  [0.90 ] |
| └─ GPT-4.1              | ----------------------------------------------------   | MaxTok [1200 ] |
|                         | 给我一个更激进的市场切入版本                           |                |
|                         |                                                        | Note           |
|                         | [ 输入框.......................................... ]   | 切换模型=新分支|
|                         |                                      [ Send ]         |                |
+-------------------------+--------------------------------------------------------+----------------+
```

展开态侧边面板显示：

- `Active Model`
- `System Prompt`
- `Temperature`
- `Top P`
- `Max Tokens`
- 提示文案：`切换模型=新分支`

### 7.2 设计说明

#### 设计理念

把“切换模型会生成一个新分支”提升为产品核心心智，而不是隐藏在底层逻辑里。  
产品不是强调“连续聊天”，而是强调“保留原路径、派生新路径、比较不同模型思路”。

#### 交互原则

- 左栏不是普通聊天列表，而是 **Thread Map**
- 中间区域始终聚焦当前活跃分支
- 参数能力默认隐藏，只在点击 **Prompt Tuning** 后以右侧抽屉形式出现
- 抽屉展开后，主工作区和当前分支上下文仍保持可见，避免参数调整打断阅读
- 模型切换动作必须被用户理解为“创建新分支”，而不是“覆写当前对话”

#### 用户价值

- 用户可以放心尝试不同模型，不担心污染当前结果
- 用户能理解“同一任务在不同模型下的演化路径”
- 会话的价值从“单条聊天记录”提升为“思考树节点”

#### 风险与注意点

- 初次上手用户可能不理解“分支”概念，需要在界面中强化提示
- 若参数面板的展开反馈不够明确，用户可能误以为设置入口不存在
- 若左栏分支层级过深，后续需要折叠与筛选机制
- MVP 先做“来源关系可感知”，不做完整树状可视化管理

## 8. 架构设计蓝图

### 8.1 核心流程图

```mermaid
sequenceDiagram
    participant U as User
    participant UI as Branch-first Studio
    participant API as Backend API
    participant S as Conversation Service
    participant GW as Model Gateway
    participant DB as Data Store
    participant P as Model Provider

    U->>UI: 在当前分支输入消息
    UI->>API: POST /conversations/:id/messages
    API->>S: sendMessage(userId, conversationId, content, params)
    S->>DB: 写入 user message
    S->>GW: generateAssistantReply(modelId, history, params)
    GW->>P: 调用供应商模型
    P-->>GW: 返回模型结果
    GW-->>S: content + status + latency
    S->>DB: 写入 assistant message 与 request log
    S-->>API: 返回更新后的 conversation detail
    API-->>UI: 刷新当前分支

    U->>UI: 在已有分支切换模型
    UI->>API: POST /conversations/:id/branch
    API->>S: branchConversation(userId, sourceConversationId, newModelId)
    S->>DB: 读取原会话历史
    S->>DB: 创建新 conversation(sourceConversationId)
    S->>DB: 复制历史消息到新会话
    S-->>API: 返回新分支会话
    API-->>UI: 切换到新分支窗口
```

### 8.2 组件交互说明

当前仓库为空，因此本次不存在需要兼容的现有业务模块。  
后续实现应全部以新增模块方式落地。

#### 建议模块划分

- `auth module`
  - 负责注册、登录、Session 管理、当前用户身份解析
- `conversation module`
  - 负责会话创建、会话列表、会话详情、分支创建
- `message module`
  - 负责用户消息写入、助手消息写入、参数快照持久化
- `model catalog module`
  - 负责模型目录、默认参数、供应商映射
- `model gateway module`
  - 负责统一不同供应商接口的调用方式
- `request log module`
  - 负责记录调用状态、延迟和错误码
- `frontend workspace module`
  - 负责 Thread Map、当前分支区、`Prompt Tuning` 按钮、侧边参数抽屉、模型切换器

#### 模块调用关系

- 前端工作台调用认证接口和会话接口
- 会话模块调用消息模块和模型目录模块
- 消息模块调用模型网关模块
- 模型网关模块调用外部模型供应商
- 会话模块与消息模块共同依赖数据存储层
- 请求日志模块由消息模块或模型网关回写

### 8.3 技术选型与风险

#### 建议技术选型

- 前端：Next.js App Router
- 语言：TypeScript
- UI：React + 自定义设计系统
- 认证：邮箱密码登录 + Session Cookie
- 持久化：MVP 可先用轻量数据库或本地存储抽象，正式版建议数据库
- 模型接入：统一模型网关，优先接 OpenAI 与 Anthropic

#### 关键风险

- 如果用本地文件存储，后续会面临并发和部署扩展问题
- 不同供应商的请求格式和错误语义不同，网关层必须统一抽象
- 分支关系一旦增多，前端导航信息密度会迅速上升
- 若模型切换过于“丝滑”却没有提示，用户会误以为是在原地覆写
- 若抽屉动画、遮罩或关闭方式设计不清晰，会影响高级参数的可发现性与可恢复性

## 9. 交付边界

### 本次已正式锁定

- 产品路线图
- MVP 范围
- 核心业务规则
- 数据契约
- 选定原型：Branch-first Studio
- 架构设计蓝图

### 本次未进入执行

- 前端实现
- 后端实现
- 数据库建模落地
- 真实模型供应商接入
- 测试与部署

## 10. 存档说明

本文件为当前确认版需求存档。  
后续若出现新需求或交互变更，必须先更新顶部“需求变更记录”，再同步修订对应章节。
