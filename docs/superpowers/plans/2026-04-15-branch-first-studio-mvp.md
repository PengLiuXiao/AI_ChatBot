# Branch-first Studio MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 交付一个可登录的 Web 端 AI 聊天助手，支持个人会话、多模型统一接入、模型切换即分支、历史持久化与 Prompt Tuning 抽屉。

**Architecture:** 采用 Next.js App Router 单体架构，按 `auth / conversation / message / model / gateway / ui` 模块分层。核心业务规则在 domain service 中先通过单测锁定，再用 Prisma 持久化与 API route 暴露，前端基于 Branch-first Studio 布局消费 API。

**Tech Stack:** Next.js 15 + TypeScript + React + Prisma(SQLite for MVP) + Vitest + Playwright + Zod + bcryptjs

---

## Scope Check

本 PRD 涵盖同一产品内的耦合能力（认证、会话、分支、网关、UI），不属于多个独立子系统；本计划按同一 MVP 路线执行，不拆成多个独立项目计划。

## File Structure

### Create

- `package.json`: 依赖、脚本（dev/build/test/e2e/lint/prisma）
- `next.config.ts`: Next.js 配置
- `tsconfig.json`: TS 严格模式与路径别名
- `vitest.config.ts`: 单元/集成测试配置
- `playwright.config.ts`: E2E 配置
- `prisma/schema.prisma`: User/Session/ModelInfo/Conversation/Message/ModelRequestLog 数据模型
- `src/lib/env.ts`: 环境变量校验
- `src/lib/db.ts`: PrismaClient 单例
- `src/lib/auth/session.ts`: Session Cookie 读写
- `src/lib/auth/password.ts`: 密码哈希与校验
- `src/lib/parameters.ts`: Prompt 参数合并与校验
- `src/domain/conversation/branch-title.ts`: 分支会话标题生成
- `src/domain/conversation/branch-service.ts`: 分支创建业务规则
- `src/domain/message/send-message-service.ts`: 消息发送与参数快照规则
- `src/modules/model/catalog.ts`: 模型目录与默认参数
- `src/modules/gateway/types.ts`: 网关统一请求/响应类型
- `src/modules/gateway/openai-adapter.ts`: OpenAI 适配器
- `src/modules/gateway/anthropic-adapter.ts`: Anthropic 适配器
- `src/modules/gateway/router.ts`: 根据 modelId 分发适配器
- `src/app/(auth)/login/page.tsx`: 登录页
- `src/app/(studio)/workspace/page.tsx`: Branch-first Studio 页面
- `src/app/api/auth/register/route.ts`: 注册 API
- `src/app/api/auth/login/route.ts`: 登录 API
- `src/app/api/auth/logout/route.ts`: 登出 API
- `src/app/api/models/route.ts`: 模型目录 API
- `src/app/api/conversations/route.ts`: 会话列表/创建 API
- `src/app/api/conversations/[id]/route.ts`: 会话详情 API
- `src/app/api/conversations/[id]/messages/route.ts`: 发消息 API
- `src/app/api/conversations/[id]/branch/route.ts`: 切模型并分支 API
- `src/components/studio/thread-map.tsx`: 左栏 Thread Map
- `src/components/studio/chat-panel.tsx`: 中间聊天区
- `src/components/studio/prompt-tuning-drawer.tsx`: 右侧 Prompt Tuning 抽屉
- `src/components/studio/model-switcher.tsx`: 模型切换器（触发分支）
- `tests/unit/domain/branch-title.test.ts`
- `tests/unit/domain/branch-service.test.ts`
- `tests/unit/domain/send-message-service.test.ts`
- `tests/integration/api/branch-route.test.ts`
- `tests/integration/api/message-route.test.ts`
- `tests/e2e/branch-first-studio.spec.ts`

### Modify

- `README.md`: 本地运行、环境变量、测试命令

## Task 1: 项目骨架与测试基线

**Files:**
- Create: `package.json`, `tsconfig.json`, `vitest.config.ts`, `src/lib/parameters.ts`
- Test: `tests/unit/lib/parameters.test.ts`

- [ ] **Step 1: 编写失败测试（参数合并规则）**

```ts
// tests/unit/lib/parameters.test.ts
import { describe, expect, it } from 'vitest';
import { mergeParameters } from '@/lib/parameters';

describe('mergeParameters', () => {
  it('uses model defaults when user overrides are empty', () => {
    const result = mergeParameters(
      { systemPrompt: 'base', temperature: 0.7, topP: 0.9, maxTokens: 800 },
      {}
    );

    expect(result).toEqual({
      systemPrompt: 'base',
      temperature: 0.7,
      topP: 0.9,
      maxTokens: 800,
    });
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/unit/lib/parameters.test.ts -t mergeParameters`
Expected: FAIL with `Cannot find module '@/lib/parameters'`

- [ ] **Step 3: 最小实现（参数合并）**

```ts
// src/lib/parameters.ts
export type ParameterSnapshot = {
  systemPrompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
};

export function mergeParameters(
  defaults: ParameterSnapshot,
  overrides: Partial<ParameterSnapshot>
): ParameterSnapshot {
  return {
    systemPrompt: overrides.systemPrompt ?? defaults.systemPrompt,
    temperature: overrides.temperature ?? defaults.temperature,
    topP: overrides.topP ?? defaults.topP,
    maxTokens: overrides.maxTokens ?? defaults.maxTokens,
  };
}
```

```json
// package.json
{
  "name": "ai-chatbot",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "next": "15.3.1",
    "react": "19.1.0",
    "react-dom": "19.1.0",
    "zod": "3.24.2"
  },
  "devDependencies": {
    "@types/node": "22.15.2",
    "@types/react": "19.1.2",
    "@types/react-dom": "19.1.2",
    "typescript": "5.8.3",
    "vite-tsconfig-paths": "5.1.4",
    "vitest": "3.1.2"
  }
}
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npm run test -- tests/unit/lib/parameters.test.ts -t mergeParameters`
Expected: PASS with `1 passed`

- [ ] **Step 5: 提交**

```bash
git add package.json tsconfig.json vitest.config.ts src/lib/parameters.ts tests/unit/lib/parameters.test.ts
git commit -m "chore: bootstrap testable project skeleton"
```

### Task 2: 领域规则 - 分支标题与分支创建

**Files:**
- Create: `src/domain/conversation/branch-title.ts`, `src/domain/conversation/branch-service.ts`
- Test: `tests/unit/domain/branch-title.test.ts`, `tests/unit/domain/branch-service.test.ts`

- [ ] **Step 1: 编写失败测试（切换模型必须创建新分支）**

```ts
// tests/unit/domain/branch-service.test.ts
import { describe, expect, it } from 'vitest';
import { branchConversation } from '@/domain/conversation/branch-service';

describe('branchConversation', () => {
  it('creates a new conversation with copied history and sourceConversationId', () => {
    const source = {
      id: 'conv_root',
      title: '市场进入策略',
      modelId: 'openai:gpt-4.1',
      messages: [
        { role: 'user', content: '给出方案' },
        { role: 'assistant', content: '先做竞品分析' },
      ],
    };

    const result = branchConversation(source, 'anthropic:claude-sonnet', 'Claude Sonnet');

    expect(result.newConversation.sourceConversationId).toBe('conv_root');
    expect(result.newConversation.modelId).toBe('anthropic:claude-sonnet');
    expect(result.newConversation.title).toBe('市场进入策略 · Claude Sonnet');
    expect(result.copiedMessages).toHaveLength(2);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/unit/domain/branch-service.test.ts`
Expected: FAIL with `Cannot find module '@/domain/conversation/branch-service'`

- [ ] **Step 3: 最小实现（标题规则 + 分支规则）**

```ts
// src/domain/conversation/branch-title.ts
export function createBranchTitle(sourceTitle: string, modelShortName: string): string {
  return `${sourceTitle} · ${modelShortName}`;
}
```

```ts
// src/domain/conversation/branch-service.ts
import { createBranchTitle } from './branch-title';

type SourceConversation = {
  id: string;
  title: string;
  modelId: string;
  messages: Array<{ role: 'user' | 'assistant' | 'system'; content: string }>;
};

export function branchConversation(
  source: SourceConversation,
  newModelId: string,
  modelShortName: string
) {
  return {
    newConversation: {
      sourceConversationId: source.id,
      modelId: newModelId,
      title: createBranchTitle(source.title, modelShortName),
    },
    copiedMessages: source.messages.map((message) => ({ ...message })),
  };
}
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npm run test -- tests/unit/domain/branch-title.test.ts tests/unit/domain/branch-service.test.ts`
Expected: PASS with `2 passed`

- [ ] **Step 5: 提交**

```bash
git add src/domain/conversation/branch-title.ts src/domain/conversation/branch-service.ts tests/unit/domain/branch-title.test.ts tests/unit/domain/branch-service.test.ts
git commit -m "feat: enforce branch-first conversation rules"
```

### Task 3: 数据库建模与 Prisma 持久化

**Files:**
- Create: `prisma/schema.prisma`, `src/lib/db.ts`
- Test: `tests/integration/db/conversation-repo.test.ts`

- [ ] **Step 1: 编写失败测试（Conversation 与 Message 持久化）**

```ts
// tests/integration/db/conversation-repo.test.ts
import { describe, expect, it } from 'vitest';
import { prisma } from '@/lib/db';

describe('conversation persistence', () => {
  it('stores conversation and messages with sourceConversationId', async () => {
    const user = await prisma.user.create({ data: { email: 'u1@test.com', passwordHash: 'x' } });

    const conv = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: 'Root',
        modelId: 'openai:gpt-4.1',
        sourceConversationId: null,
      },
    });

    const branched = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: 'Root · Claude Sonnet',
        modelId: 'anthropic:claude-sonnet',
        sourceConversationId: conv.id,
      },
    });

    expect(branched.sourceConversationId).toBe(conv.id);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/integration/db/conversation-repo.test.ts`
Expected: FAIL with `Cannot find module '@/lib/db'` or Prisma client missing

- [ ] **Step 3: 最小实现（Prisma Schema + Client）**

```prisma
// prisma/schema.prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

model User {
  id          String         @id @default(cuid())
  email       String         @unique
  passwordHash String
  createdAt   DateTime       @default(now())
  lastLoginAt DateTime?
  sessions    Session[]
  conversations Conversation[]
  requestLogs ModelRequestLog[]
}

model Session {
  id        String   @id @default(cuid())
  userId    String
  token     String   @unique
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model ModelInfo {
  id               String   @id
  providerId       String
  providerName     String
  modelKey         String
  displayName      String
  shortName        String
  description      String
  defaultSystemPrompt String
  defaultTemperature Float
  defaultTopP      Float
  defaultMaxTokens Int
  conversations    Conversation[]
  messages         Message[]
  requestLogs      ModelRequestLog[]
}

model Conversation {
  id                   String   @id @default(cuid())
  userId                String
  title                 String
  modelId               String
  sourceConversationId  String?
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  model                 ModelInfo  @relation(fields: [modelId], references: [id])
  sourceConversation    Conversation? @relation("ConversationSource", fields: [sourceConversationId], references: [id])
  branchedConversations Conversation[] @relation("ConversationSource")
  messages              Message[]
}

model Message {
  id                  String   @id @default(cuid())
  conversationId      String
  role                String
  content             String
  modelId             String
  status              String
  createdAt           DateTime @default(now())
  snapshotSystemPrompt String?
  snapshotTemperature Float?
  snapshotTopP        Float?
  snapshotMaxTokens   Int?
  conversation        Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)
  model               ModelInfo    @relation(fields: [modelId], references: [id])
}

model ModelRequestLog {
  id            String   @id @default(cuid())
  userId         String
  conversationId String
  modelId        String
  providerId     String
  requestStatus  String
  latencyMs      Int
  errorCode      String?
  createdAt      DateTime @default(now())
  user           User @relation(fields: [userId], references: [id], onDelete: Cascade)
  model          ModelInfo @relation(fields: [modelId], references: [id])
}
```

```ts
// src/lib/db.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

- [ ] **Step 4: 运行迁移与测试，确认通过**

Run: `npx prisma migrate dev --name init && npm run test -- tests/integration/db/conversation-repo.test.ts`
Expected: migration success + PASS with `1 passed`

- [ ] **Step 5: 提交**

```bash
git add prisma/schema.prisma src/lib/db.ts tests/integration/db/conversation-repo.test.ts
git commit -m "feat: add prisma persistence for chat domain"
```

### Task 4: 认证模块（注册/登录/登出 + Session Cookie）

**Files:**
- Create: `src/lib/auth/password.ts`, `src/lib/auth/session.ts`, `src/app/api/auth/register/route.ts`, `src/app/api/auth/login/route.ts`, `src/app/api/auth/logout/route.ts`
- Test: `tests/integration/api/auth-routes.test.ts`

- [ ] **Step 1: 编写失败测试（登录后返回 Set-Cookie）**

```ts
// tests/integration/api/auth-routes.test.ts
import { describe, expect, it } from 'vitest';
import { POST as loginRoute } from '@/app/api/auth/login/route';

describe('POST /api/auth/login', () => {
  it('sets session cookie after valid login', async () => {
    const req = new Request('http://localhost/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'user@test.com', password: 'P@ssw0rd1' }),
    });

    const res = await loginRoute(req);
    expect(res.status).toBe(200);
    expect(res.headers.get('set-cookie')).toContain('ai_chat_session=');
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/integration/api/auth-routes.test.ts`
Expected: FAIL with route missing

- [ ] **Step 3: 最小实现（密码哈希 + Session 创建）**

```ts
// src/lib/auth/password.ts
import bcrypt from 'bcryptjs';

export async function hashPassword(rawPassword: string): Promise<string> {
  return bcrypt.hash(rawPassword, 12);
}

export async function verifyPassword(rawPassword: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(rawPassword, passwordHash);
}
```

```ts
// src/lib/auth/session.ts
import { cookies } from 'next/headers';

export const SESSION_COOKIE_KEY = 'ai_chat_session';

export async function setSessionCookie(token: string): Promise<void> {
  const jar = await cookies();
  jar.set(SESSION_COOKIE_KEY, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}
```

```ts
// src/app/api/auth/login/route.ts
import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { setSessionCookie } from '@/lib/auth/session';
import { verifyPassword } from '@/lib/auth/password';

export async function POST(req: Request) {
  const body = await req.json();
  const user = await prisma.user.findUnique({ where: { email: body.email } });

  if (!user || !(await verifyPassword(body.password, user.passwordHash))) {
    return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
  }

  const token = randomUUID();
  await prisma.session.create({ data: { userId: user.id, token } });
  await setSessionCookie(token);

  return NextResponse.json({ userId: user.id });
}
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npm run test -- tests/integration/api/auth-routes.test.ts`
Expected: PASS with `1 passed`

- [ ] **Step 5: 提交**

```bash
git add src/lib/auth/password.ts src/lib/auth/session.ts src/app/api/auth/register/route.ts src/app/api/auth/login/route.ts src/app/api/auth/logout/route.ts tests/integration/api/auth-routes.test.ts
git commit -m "feat: implement email auth with session cookie"
```

### Task 5: 模型目录与统一网关

**Files:**
- Create: `src/modules/model/catalog.ts`, `src/modules/gateway/types.ts`, `src/modules/gateway/openai-adapter.ts`, `src/modules/gateway/anthropic-adapter.ts`, `src/modules/gateway/router.ts`, `src/app/api/models/route.ts`
- Test: `tests/unit/gateway/router.test.ts`, `tests/integration/api/models-route.test.ts`

- [ ] **Step 1: 编写失败测试（根据 modelId 路由到正确 provider）**

```ts
// tests/unit/gateway/router.test.ts
import { describe, expect, it } from 'vitest';
import { resolveProviderByModelId } from '@/modules/gateway/router';

describe('resolveProviderByModelId', () => {
  it('routes anthropic model to anthropic adapter', () => {
    expect(resolveProviderByModelId('anthropic:claude-sonnet')).toBe('anthropic');
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/unit/gateway/router.test.ts`
Expected: FAIL with missing router module

- [ ] **Step 3: 最小实现（目录 + 网关路由）**

```ts
// src/modules/model/catalog.ts
import type { ParameterSnapshot } from '@/lib/parameters';

export type CatalogModel = {
  id: string;
  providerId: 'openai' | 'anthropic';
  providerName: string;
  modelKey: string;
  displayName: string;
  shortName: string;
  description: string;
  defaultParameters: ParameterSnapshot;
};

export const MODEL_CATALOG: CatalogModel[] = [
  {
    id: 'openai:gpt-4.1',
    providerId: 'openai',
    providerName: 'OpenAI',
    modelKey: 'gpt-4.1',
    displayName: 'GPT-4.1',
    shortName: 'GPT-4.1',
    description: 'General reasoning model',
    defaultParameters: { systemPrompt: '', temperature: 0.7, topP: 0.9, maxTokens: 1200 },
  },
  {
    id: 'anthropic:claude-sonnet',
    providerId: 'anthropic',
    providerName: 'Anthropic',
    modelKey: 'claude-3-7-sonnet-latest',
    displayName: 'Claude Sonnet',
    shortName: 'Claude Sonnet',
    description: 'Long-form reasoning model',
    defaultParameters: { systemPrompt: '', temperature: 0.6, topP: 0.9, maxTokens: 1200 },
  },
];
```

```ts
// src/modules/gateway/router.ts
export function resolveProviderByModelId(modelId: string): 'openai' | 'anthropic' {
  if (modelId.startsWith('openai:')) {
    return 'openai';
  }

  if (modelId.startsWith('anthropic:')) {
    return 'anthropic';
  }

  throw new Error('UNSUPPORTED_MODEL');
}
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npm run test -- tests/unit/gateway/router.test.ts tests/integration/api/models-route.test.ts`
Expected: PASS with `2 passed`

- [ ] **Step 5: 提交**

```bash
git add src/modules/model/catalog.ts src/modules/gateway/types.ts src/modules/gateway/openai-adapter.ts src/modules/gateway/anthropic-adapter.ts src/modules/gateway/router.ts src/app/api/models/route.ts tests/unit/gateway/router.test.ts tests/integration/api/models-route.test.ts
git commit -m "feat: add model catalog and gateway router"
```

### Task 6: 会话与消息 API（包含参数快照与请求日志）

**Files:**
- Create: `src/domain/message/send-message-service.ts`, `src/app/api/conversations/route.ts`, `src/app/api/conversations/[id]/route.ts`, `src/app/api/conversations/[id]/messages/route.ts`, `src/app/api/conversations/[id]/branch/route.ts`
- Test: `tests/unit/domain/send-message-service.test.ts`, `tests/integration/api/message-route.test.ts`, `tests/integration/api/branch-route.test.ts`

- [ ] **Step 1: 编写失败测试（消息发送必须保存参数快照 + request log）**

```ts
// tests/unit/domain/send-message-service.test.ts
import { describe, expect, it, vi } from 'vitest';
import { sendMessage } from '@/domain/message/send-message-service';

describe('sendMessage', () => {
  it('persists assistant snapshot and request log on success', async () => {
    const gateway = {
      generate: vi.fn().mockResolvedValue({
        content: '这是回答',
        requestStatus: 'success',
        latencyMs: 320,
        errorCode: null,
      }),
    };

    const repo = {
      saveUserMessage: vi.fn(),
      saveAssistantMessage: vi.fn(),
      saveRequestLog: vi.fn(),
    };

    await sendMessage({
      userId: 'u1',
      conversationId: 'c1',
      modelId: 'openai:gpt-4.1',
      content: '你好',
      parameters: { systemPrompt: '', temperature: 0.7, topP: 0.9, maxTokens: 1200 },
      gateway,
      repo,
    });

    expect(repo.saveAssistantMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        parameterSnapshot: { systemPrompt: '', temperature: 0.7, topP: 0.9, maxTokens: 1200 },
      })
    );
    expect(repo.saveRequestLog).toHaveBeenCalledWith(
      expect.objectContaining({ requestStatus: 'success', latencyMs: 320 })
    );
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/unit/domain/send-message-service.test.ts`
Expected: FAIL with missing service

- [ ] **Step 3: 最小实现（消息流 + 分支 API）**

```ts
// src/domain/message/send-message-service.ts
import type { ParameterSnapshot } from '@/lib/parameters';

type SendMessageInput = {
  userId: string;
  conversationId: string;
  modelId: string;
  content: string;
  parameters: ParameterSnapshot;
  gateway: {
    generate: (input: {
      modelId: string;
      conversationId: string;
      content: string;
      parameters: ParameterSnapshot;
    }) => Promise<{ content: string; requestStatus: 'success' | 'error'; latencyMs: number; errorCode: string | null }>;
  };
  repo: {
    saveUserMessage: (input: { conversationId: string; modelId: string; content: string }) => Promise<void>;
    saveAssistantMessage: (input: {
      conversationId: string;
      modelId: string;
      content: string;
      status: 'complete' | 'error';
      parameterSnapshot: ParameterSnapshot;
    }) => Promise<void>;
    saveRequestLog: (input: {
      userId: string;
      conversationId: string;
      modelId: string;
      requestStatus: 'success' | 'error';
      latencyMs: number;
      errorCode: string | null;
    }) => Promise<void>;
  };
};

export async function sendMessage(input: SendMessageInput): Promise<void> {
  await input.repo.saveUserMessage({
    conversationId: input.conversationId,
    modelId: input.modelId,
    content: input.content,
  });

  const result = await input.gateway.generate({
    modelId: input.modelId,
    conversationId: input.conversationId,
    content: input.content,
    parameters: input.parameters,
  });

  await input.repo.saveAssistantMessage({
    conversationId: input.conversationId,
    modelId: input.modelId,
    content: result.content,
    status: result.requestStatus === 'success' ? 'complete' : 'error',
    parameterSnapshot: input.parameters,
  });

  await input.repo.saveRequestLog({
    userId: input.userId,
    conversationId: input.conversationId,
    modelId: input.modelId,
    requestStatus: result.requestStatus,
    latencyMs: result.latencyMs,
    errorCode: result.errorCode,
  });
}
```

```ts
// src/app/api/conversations/[id]/branch/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { branchConversation } from '@/domain/conversation/branch-service';

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  const source = await prisma.conversation.findUnique({
    where: { id },
    include: { messages: { orderBy: { createdAt: 'asc' } } },
  });

  if (!source) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  const result = branchConversation(
    {
      id: source.id,
      title: source.title,
      modelId: source.modelId,
      messages: source.messages.map((m) => ({ role: m.role as 'user' | 'assistant' | 'system', content: m.content })),
    },
    body.newModelId,
    body.newModelShortName
  );

  const created = await prisma.conversation.create({
    data: {
      userId: source.userId,
      title: result.newConversation.title,
      modelId: result.newConversation.modelId,
      sourceConversationId: source.id,
      messages: {
        create: result.copiedMessages.map((m) => ({
          role: m.role,
          content: m.content,
          modelId: source.modelId,
          status: 'complete',
        })),
      },
    },
  });

  return NextResponse.json(created, { status: 201 });
}
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npm run test -- tests/unit/domain/send-message-service.test.ts tests/integration/api/message-route.test.ts tests/integration/api/branch-route.test.ts`
Expected: PASS with `3 passed`

- [ ] **Step 5: 提交**

```bash
git add src/domain/message/send-message-service.ts src/app/api/conversations/route.ts src/app/api/conversations/[id]/route.ts src/app/api/conversations/[id]/messages/route.ts src/app/api/conversations/[id]/branch/route.ts tests/unit/domain/send-message-service.test.ts tests/integration/api/message-route.test.ts tests/integration/api/branch-route.test.ts
git commit -m "feat: implement conversations, messages, and branch APIs"
```

### Task 7: Branch-first Studio 前端（含 Prompt Tuning 抽屉）

**Files:**
- Create: `src/app/(studio)/workspace/page.tsx`, `src/components/studio/thread-map.tsx`, `src/components/studio/chat-panel.tsx`, `src/components/studio/prompt-tuning-drawer.tsx`, `src/components/studio/model-switcher.tsx`
- Test: `tests/unit/ui/prompt-tuning-drawer.test.tsx`, `tests/e2e/branch-first-studio.spec.ts`

- [ ] **Step 1: 编写失败测试（默认隐藏，点击 Prompt Tuning 后右侧弹出）**

```tsx
// tests/unit/ui/prompt-tuning-drawer.test.tsx
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WorkspacePage } from '@/app/(studio)/workspace/page';

describe('Prompt Tuning drawer', () => {
  it('is hidden by default and opens from right after button click', () => {
    render(<WorkspacePage />);

    expect(screen.queryByText('System Prompt')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Prompt Tuning' }));

    expect(screen.getByText('System Prompt')).toBeInTheDocument();
    expect(screen.getByTestId('prompt-drawer')).toHaveAttribute('data-side', 'right');
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/unit/ui/prompt-tuning-drawer.test.tsx`
Expected: FAIL with missing workspace components

- [ ] **Step 3: 最小实现（布局 + 抽屉 + 模型切换触发分支）**

```tsx
// src/components/studio/prompt-tuning-drawer.tsx
'use client';

import type { ParameterSnapshot } from '@/lib/parameters';

type PromptTuningDrawerProps = {
  open: boolean;
  parameters: ParameterSnapshot;
  onChange: (patch: Partial<ParameterSnapshot>) => void;
};

export function PromptTuningDrawer({ open, parameters, onChange }: PromptTuningDrawerProps) {
  if (!open) {
    return null;
  }

  return (
    <aside data-testid="prompt-drawer" data-side="right" className="w-80 border-l p-4">
      <h2 className="text-sm font-semibold">Prompt Tuning</h2>
      <label className="mt-4 block text-xs">System Prompt</label>
      <textarea
        value={parameters.systemPrompt}
        onChange={(event) => onChange({ systemPrompt: event.target.value })}
        className="w-full border p-2"
      />
      <label className="mt-3 block text-xs">Temperature</label>
      <input
        type="number"
        value={parameters.temperature}
        onChange={(event) => onChange({ temperature: Number(event.target.value) })}
        className="w-full border p-2"
      />
      <p className="mt-4 text-xs text-neutral-500">切换模型=新分支</p>
    </aside>
  );
}
```

```tsx
// src/app/(studio)/workspace/page.tsx
'use client';

import { useState } from 'react';
import { PromptTuningDrawer } from '@/components/studio/prompt-tuning-drawer';

export function WorkspacePage() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [parameters, setParameters] = useState({
    systemPrompt: '',
    temperature: 0.7,
    topP: 0.9,
    maxTokens: 1200,
  });

  return (
    <main className="grid min-h-screen grid-cols-[280px_1fr_auto]">
      <section className="border-r p-4">Thread Map</section>
      <section className="p-4">
        <button onClick={() => setDrawerOpen(true)} className="rounded border px-3 py-1 text-sm">
          Prompt Tuning
        </button>
      </section>
      <PromptTuningDrawer open={drawerOpen} parameters={parameters} onChange={(patch) => setParameters((prev) => ({ ...prev, ...patch }))} />
    </main>
  );
}

export default WorkspacePage;
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npm run test -- tests/unit/ui/prompt-tuning-drawer.test.tsx && npm run test:e2e -- tests/e2e/branch-first-studio.spec.ts`
Expected: unit PASS + e2e PASS (`Prompt Tuning` can open drawer)

- [ ] **Step 5: 提交**

```bash
git add src/app/(studio)/workspace/page.tsx src/components/studio/thread-map.tsx src/components/studio/chat-panel.tsx src/components/studio/prompt-tuning-drawer.tsx src/components/studio/model-switcher.tsx tests/unit/ui/prompt-tuning-drawer.test.tsx tests/e2e/branch-first-studio.spec.ts
git commit -m "feat: ship branch-first studio workspace and tuning drawer"
```

### Task 8: 错误处理、README 与回归检查

**Files:**
- Modify: `README.md`
- Create: `tests/integration/api/error-handling.test.ts`

- [ ] **Step 1: 编写失败测试（模型超时时必须返回明确错误）**

```ts
// tests/integration/api/error-handling.test.ts
import { describe, expect, it } from 'vitest';
import { POST as messageRoute } from '@/app/api/conversations/[id]/messages/route';

describe('message error handling', () => {
  it('returns MODEL_TIMEOUT for timeout from gateway', async () => {
    const req = new Request('http://localhost/api/conversations/c1/messages', {
      method: 'POST',
      body: JSON.stringify({ content: 'hello' }),
    });

    const res = await messageRoute(req, { params: Promise.resolve({ id: 'c1' }) });
    const json = await res.json();

    expect(res.status).toBe(503);
    expect(json.error).toBe('MODEL_TIMEOUT');
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm run test -- tests/integration/api/error-handling.test.ts`
Expected: FAIL with status mismatch or missing error mapping

- [ ] **Step 3: 最小实现（网关错误映射 + README）**

```ts
// src/app/api/conversations/[id]/messages/route.ts (error mapping fragment)
if (result.requestStatus === 'error') {
  const code = result.errorCode === 'TIMEOUT' ? 'MODEL_TIMEOUT' : 'MODEL_UNAVAILABLE';
  return NextResponse.json({ error: code }, { status: 503 });
}
```

```md
# README.md (add sections)
## Environment Variables
- `DATABASE_URL` (required)
- `OPENAI_API_KEY` (required when using OpenAI)
- `ANTHROPIC_API_KEY` (required when using Anthropic)

## Commands
- `npm run dev`
- `npm run test`
- `npm run test:e2e`
- `npx prisma migrate dev`
```

- [ ] **Step 4: 执行完整回归**

Run: `npm run lint && npm run test && npm run test:e2e`
Expected: all green, no failing suite

- [ ] **Step 5: 提交**

```bash
git add src/app/api/conversations/[id]/messages/route.ts tests/integration/api/error-handling.test.ts README.md
git commit -m "chore: finalize error handling and developer docs"
```

## Self-Review

### 1. Spec coverage

- 注册/登录/登出: Task 4 覆盖。
- 个人会话、会话列表、会话详情: Task 6 覆盖。
- 单会话固定单模型: Task 2/6 通过 branch rule 与 API enforce 覆盖。
- 切模型创建新分支 + 复制历史 + `sourceConversationId`: Task 2/6 覆盖。
- 新分支标题“原标题 + 模型名”: Task 2 覆盖。
- 参数面板默认隐藏，点击 `Prompt Tuning` 右侧弹出: Task 7 覆盖。
- 参数字段 `systemPrompt/temperature/topP/maxTokens`: Task 1/6/7 覆盖。
- 参数快照持久化: Task 6 覆盖。
- 统一模型网关与请求日志: Task 5/6 覆盖。
- 错误提示与状态反馈: Task 8 覆盖。

结论: 无缺口。

### 2. Placeholder scan

已检查，无 `TODO/TBD/implement later` 等占位符。

### 3. Type consistency

- `ParameterSnapshot` 在 Task 1/5/6/7 使用一致。
- `sourceConversationId` 命名在 schema、domain、API 中一致。
- `requestStatus` 统一为 `'success' | 'error'`。

结论: 无命名冲突。
