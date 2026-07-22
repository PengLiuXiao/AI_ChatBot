# AI Chat PRD

## 需求变更记录

| 变更日期 | 版本 | 变更内容 |
| --- | --- | --- |
| 2026-04-15 | v0.1 | 确认产品方向为面向小团队成员的 Web 端 AI 聊天助手，支持多家模型供应商统一接入、个人独立会话、历史记录与高级参数控制。 |
| 2026-04-15 | v0.2 | 确认关键业务规则：用户在任意已有对话中切换模型时，不在原会话内直接切换，而是复制上下文并开启一个新的对话窗口。 |
| 2026-04-15 | v0.3 | 完成 MVP 原型评审，正式选定 **原型 2：Branch-first Studio** 作为确认版交互方案。 |
| 2026-04-15 | v0.4 | 调整原型 2 交互：参数面板默认隐藏，点击按钮 **Prompt Tuning** 时从页面右侧弹出；弹出后的布局与原型 2 现有右栏面板一致。 |
| 2026-05-03 | v0.5 | 在保留原 PRD 的基础上，按当前仓库实现状态同步修订：补充 MVP 已实现范围、更新数据契约与技术现状，并将“下一步完善方向”收口为当前优先级。 |
| 2026-05-04 | v0.6 | 将 PRD 明确调整为“双层文档”结构：第一层记录当前已实现产品现状，第二层记录下一阶段路线图，避免现状与规划混写。 |
| 2026-07-22 | v0.7 | 工作区采用 Open Design Lovable 视觉；历史会话改为按更新时间排序的扁平列表；从已有会话选择不同模型时每次都创建新的直接子分支。产品品牌统一为“LLM 对话平台”。 |
| 2026-07-22 | v0.8 | 内置模型目录收敛为单一 Agnes 2.0 Flash，通过 Agnes APIHub 的 OpenAI-compatible 接口接入。 |

## 1. 核心目标 (Mission)

打造一个让用户能在同一工作台中快速切换主流大模型，并以“分支会话”的方式保留完整上下文和思考路径的高可控 AI 聊天产品。

## 1.1 文档使用方式

本 PRD 按“双层文档”方式维护：

- 第一层：记录当前仓库已经实现的产品现状，作为评估现阶段能力边界的依据
- 第二层：记录下一阶段路线图，作为后续版本迭代与优先级判断的依据
- 核心业务规则、数据契约、原型和架构章节同时服务于这两层，但默认以当前代码现实为基线

## 2. 用户画像 (Persona)

### 目标用户

- 小团队中的个人成员，如产品经理、运营、市场、研究人员、开发者
- 用户以“个人工作台”方式使用产品，而不是团队协作空间

### 核心痛点

- 不同大模型分散在不同平台，切换成本高
- 想基于同一上下文尝试不同模型，但不希望破坏原始对话链路
- 现有聊天产品通常强调“连续对话”，不强调“分支比较”
- 高级用户希望控制输出参数，但不想界面沦为开发者控制台

## 3. 第一层：当前已实现产品现状

### 3.0 现状判断

项目当前阶段已经从“定义 MVP”进入“迭代 MVP”。  
这意味着本层重点不再是讨论要不要做，而是明确已经做到了哪里、哪些能力可用于继续演进。

### 3.1 已实现

- 邮箱注册、登录、登出与 Cookie Session 鉴权
- 个人独立会话体系
- 会话列表、聊天主界面、会话置顶、重命名、删除
- 单会话固定单模型
- 单模型目录，按环境变量暴露 Agnes 2.0 Flash
- 当前默认接入 Agnes APIHub，模型 ID 为 `agnes:agnes-2.0-flash`
- 在已有对话中选择不同模型时，每次都复制当前历史并新建直接子分支，即使同模型分支已经存在也不复用
- 原会话保持不变，新会话保留来源关系
- 新会话标题默认采用“原标题 + 模型名”
- 历史列表按“置顶 / 最近”分组，组内按更新时间倒序扁平展示
- 分支标题后的独立分叉图标通过悬停或键盘聚焦显示来源会话标题
- 文本输入、流式文本输出与基础 Markdown 展示
- 高级参数面板默认隐藏，点击 **Prompt Tuning** 后从右侧弹出
- 可调基础参数：
  - `systemPrompt`
  - `temperature`
  - `topP`
  - `maxTokens`
- 历史会话持久化
- 统一模型网关
- 模型请求日志
- 基础错误提示、状态反馈与测试覆盖

### 3.2 当前仍待补齐

- 历史会话管理能力仍然偏弱，当前缺少高效检索、整理和沉淀机制
- 分支来源已可通过图标与 Tooltip 查看，但跨分支结果对比体验仍需继续增强
- 对话异常后的恢复能力不足，失败重试、重新生成和发送中反馈仍需补齐
- 输入能力仍以纯文本为主，尚未覆盖文件、图片等更真实的工作场景
- 产品侧数据分析与运维观测能力不足，尚未形成成本、调用质量和使用行为的可视化闭环

### 3.3 当前阶段产品结论

- 当前产品已经具备“单用户、多模型、分支优先”的核心体验闭环
- 产品短板主要不在基础链路，而在历史管理、分支理解、恢复能力和可扩展输入
- 因此下一阶段不应回到“重做 MVP 定义”，而应围绕可用性、完成度和可扩展性继续推进

## 4. 第二层：下一阶段路线图

### 4.1 第一优先级：把 MVP 打磨成稳定演示版

- 围绕历史会话管理补齐搜索、归档、标签，提升对话数量增长后的可管理性
- 围绕分支心智补强结果切换与比较体验，让“切换模型 = 新分支”更容易理解
- 围绕对话恢复补齐失败重试、重新生成和发送中状态处理，提升连续使用稳定性
- 围绕首轮体验继续优化空状态、错误提示和移动端/窄屏可用性，降低首次上手成本

### 4.2 第二优先级：增强内容输入与复用能力

- 引入文件上传与解析，优先覆盖常见文本资料场景
- 引入图片输入，验证多模态问答是否能提升真实使用价值
- 增加 Prompt 模板与预设模式，减少重复输入和参数配置成本

### 4.3 第三优先级：增强分析与协作能力

- 建立成本统计与模型调用分析能力，为后续优化模型策略提供依据
- 支持同一问题的多模型并排比较，强化“分支优先”之外的横向比较能力
- 在单人工作台稳定后，再评估团队工作区、共享会话与用户自带 API Key 的产品边界

### 4.4 路线图取舍原则

- 优先补“高频主路径上的缺口”，不优先做概念上酷但使用频率低的能力
- 优先增强单人工作台体验，再评估团队协作边界
- 优先补齐与“分支会话”心智直接相关的能力，再扩展到多模态与分析层

## 5. 关键业务逻辑 (Business Rules)

- 每个用户只能访问自己的会话、消息和分支
- 每个会话从创建起绑定一个固定模型，不允许在原会话内直接更换模型
- 当用户在已有会话中选择不同模型时，系统必须复制当前会话历史并创建一个新的直接子分支；不得复用已有的同模型分支
- 选择当前会话已经绑定的模型时不执行操作；无活动会话时只更新新会话草稿模型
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
| `isPinned` | `boolean` | 是否置顶 |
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

## 7. 当前 UI 与交互规范

视觉与交互事实源为 Open Design 项目中的工作区、登录、注册 HTML，以及 `previews/ai-chat-workspace-polished.png`。

- 品牌：`LLM 对话平台`
- 视觉：暖纸张画布、炭黑文字与操作、暖灰边框、6/12px 克制圆角和轻量阴影
- 桌面：64px 顶栏、300px 历史栏、单一聊天主区、右侧参数抽屉
- 移动端：历史栏和参数面板变为带遮罩的覆盖抽屉，支持关闭、Escape 与焦点返回
- 历史：按“置顶 / 最近”分组，组内按更新时间倒序扁平排列；不显示树形缩进、连接线、“根会话”或“分支 N”
- 来源：根会话无分叉图标；分支只显示一个独立线性图标；悬停或键盘聚焦显示 `分叉自：{源会话标题}`
- 消息：头像、角色标签与开放式正文，不使用消息气泡卡片
- 输入器：页面唯一强视觉焦点；参数能力默认隐藏，从右侧抽屉按需展开

模型切换必须被理解为“保留原路径并创建新分支”，而不是覆盖当前会话。分叉图标只解释来源，不承担跳转。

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

当前仓库已经完成一版可运行的 MVP，实现时需要在现有模块基础上继续演进，而不是按“空仓库”从零落地。

#### 当前模块划分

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
  - 负责扁平历史列表、当前会话区、侧边参数抽屉与模型切换器

#### 当前代码落点

- `src/app`
  - 页面与 API Routes，负责登录注册、工作区入口和服务端接口
- `src/components`
  - 纯 UI 组件，负责工作区、历史会话、参数面板、聊天展示
- `src/domain`
  - 领域逻辑，负责分支标题、分支复制和消息发送流程
- `src/modules/model`
  - 模型目录与模型可用性判断
- `src/modules/gateway`
  - 模型供应商接入与统一网关
- `src/modules/workspace`
  - 工作区前端数据请求、SSE 解析与状态组装
- `src/lib`
  - 数据库、认证、参数合并等基础设施

#### 模块调用关系

- 前端工作台调用认证接口和会话接口
- 会话模块调用消息模块和模型目录模块
- 消息模块调用模型网关模块
- 模型网关模块调用外部模型供应商
- 会话模块与消息模块共同依赖数据存储层
- 请求日志模块由消息模块或模型网关回写

### 8.3 技术选型与风险

#### 当前技术选型

- 前端：Next.js App Router
- 语言：TypeScript
- UI：React + 自定义设计系统
- 认证：邮箱密码登录 + Session Cookie
- 持久化：Prisma + SQLite
- 模型接入：统一模型网关，当前内置接入 Agnes 2.0 Flash

#### 关键风险

- 当前默认使用 SQLite，后续上线到多实例或无状态环境时需要升级数据库方案
- 不同供应商的请求格式和错误语义不同，网关层必须统一抽象
- 分支关系一旦增多，前端导航信息密度会迅速上升
- 若模型切换过于“丝滑”却没有提示，用户会误以为是在原地覆写
- 若抽屉动画、遮罩或关闭方式设计不清晰，会影响高级参数的可发现性与可恢复性

## 9. 交付边界

### 当前已完成

- 选定原型：Branch-first Studio
- MVP 主流程已实现并经过单元、集成、E2E 测试覆盖
- 认证、模型目录、会话、分支、消息发送的主链路已打通
- 参数面板、历史会话操作与流式回复体验已经落地

### 下一阶段不纳入本次修订的范围

- 不在本次 PRD 修订中直接展开详细实现方案
- 不在本次 PRD 修订中重新定义全新产品方向
- 不在本次 PRD 修订中拆出新的独立规格文档

## 10. 存档说明

本文件为当前确认版需求存档。  
后续若出现新需求、优先级调整或交互变更，必须先更新顶部“需求变更记录”，再同步修订对应章节。
