import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaClient } from '@prisma/client';

const mockGetSessionUserFromRequest = vi.fn();

vi.mock('@/lib/auth/current-user', () => ({
  getSessionUserFromRequest: (...args: unknown[]) => mockGetSessionUserFromRequest(...args)
}));

const dbPath = join(tmpdir(), `ai-chatbot-message-route-${process.pid}.db`);
const databaseUrl = `file:${dbPath}`;

let prisma: PrismaClient;
let messageRoute: typeof import('@/app/api/conversations/[id]/messages/route');
const encoder = new TextEncoder();

async function seedModelInfo(
  id: string,
  providerId: string,
  providerName: string,
  displayName: string,
  shortName: string
) {
  return prisma.modelInfo.upsert({
    where: {
      id
    },
    update: {},
    create: {
      id,
      providerId,
      providerName,
      modelKey: id.split(':').pop() ?? id,
      displayName,
      shortName,
      description: `${displayName} model`,
      defaultParameters: {
        systemPrompt: 'system default',
        temperature: 0.7,
        topP: 1,
        maxTokens: 4096
      }
    }
  });
}

function providerStreamResponse(chunks: string[]) {
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      }
    }),
    {
      status: 200,
      headers: {
        'content-type': 'text/event-stream'
      }
    }
  );
}

beforeAll(async () => {
  process.env.DATABASE_URL = databaseUrl;
  rmSync(dbPath, { force: true });

  execSync('npx prisma generate', {
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl
    },
    stdio: 'inherit'
  });

  const dbModule = await import('@/lib/db');
  prisma = dbModule.prisma;

  await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "User" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "email" TEXT NOT NULL UNIQUE,
      "passwordHash" TEXT NOT NULL,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "lastLoginAt" DATETIME
    );
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ModelInfo" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "providerId" TEXT NOT NULL,
      "providerName" TEXT NOT NULL,
      "modelKey" TEXT NOT NULL,
      "displayName" TEXT NOT NULL,
      "shortName" TEXT NOT NULL,
      "description" TEXT NOT NULL,
      "defaultParameters" JSONB NOT NULL
    );
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Conversation" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "title" TEXT NOT NULL,
      "modelId" TEXT NOT NULL,
      "isPinned" BOOLEAN NOT NULL DEFAULT false,
      "sourceConversationId" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "Conversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "Conversation_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "ModelInfo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
      CONSTRAINT "Conversation_sourceConversationId_fkey" FOREIGN KEY ("sourceConversationId") REFERENCES "Conversation" ("id") ON DELETE SET NULL ON UPDATE CASCADE
    );
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Message" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "conversationId" TEXT NOT NULL,
      "role" TEXT NOT NULL,
      "content" TEXT NOT NULL,
      "modelId" TEXT NOT NULL,
      "status" TEXT NOT NULL,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "parameterSnapshot" JSONB,
      CONSTRAINT "Message_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "Message_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "ModelInfo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
    );
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "ModelRequestLog" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "conversationId" TEXT NOT NULL,
      "modelId" TEXT NOT NULL,
      "providerId" TEXT NOT NULL,
      "requestStatus" TEXT NOT NULL,
      "latencyMs" INTEGER NOT NULL,
      "errorCode" TEXT,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "ModelRequestLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "ModelRequestLog_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
      CONSTRAINT "ModelRequestLog_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "ModelInfo" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
    );
  `);

  messageRoute = await import('@/app/api/conversations/[id]/messages/route');
});

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }

  rmSync(dbPath, { force: true });
});

beforeEach(() => {
  mockGetSessionUserFromRequest.mockReset();
  mockGetSessionUserFromRequest.mockResolvedValue({
    id: 'user-1',
    email: 'user-1@example.com'
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('/api/conversations/[id]/messages', () => {
  it('returns MODEL_NOT_CONFIGURED when the conversation model is unavailable in the current env', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'route-message-unconfigured@test.com',
        passwordHash: 'hashed-password'
      }
    });
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: user.id,
      email: user.email
    });

    const model = await seedModelInfo(
      'openai:gpt-4.1',
      'openai',
      'OpenAI',
      'GPT-4.1',
      'GPT-4.1'
    );

    const conversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: '未配置模型消息路由',
        modelId: model.id
      }
    });

    const response = await messageRoute.POST(
      new Request(`http://localhost/api/conversations/${conversation.id}/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          content: '请帮我总结一下。'
        })
      }),
      {
        params: Promise.resolve({
          id: conversation.id
        })
      }
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: 'MODEL_NOT_CONFIGURED'
    });

    const persistedMessages = await prisma.message.findMany({
      where: {
        conversationId: conversation.id
      }
    });

    expect(persistedMessages).toHaveLength(0);
  });

  it('persists the assistant parameter snapshot through the route', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: '这是路由层的真实回复。'
                }
              }
            ]
          }),
          {
            status: 200,
            headers: {
              'content-type': 'application/json'
            }
          }
        )
      )
    );

    const user = await prisma.user.create({
      data: {
        email: 'route-message@test.com',
        passwordHash: 'hashed-password'
      }
    });
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: user.id,
      email: user.email
    });

    const model = await seedModelInfo(
      'agnes:agnes-2.0-flash',
      'agnes',
      'Agnes',
      'Agnes 2.0 Flash',
      'Agnes Flash'
    );

    const conversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: '消息路由',
        modelId: model.id
      }
    });

    const response = await messageRoute.POST(
      new Request(`http://localhost/api/conversations/${conversation.id}/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          content: '请帮我总结一下。',
          parameters: {
            temperature: 0.3
          }
        })
      }),
      {
        params: Promise.resolve({
          id: conversation.id
        })
      }
    );

    expect(response.status).toBe(201);

    const persistedMessages = await prisma.message.findMany({
      where: {
        conversationId: conversation.id
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    expect(persistedMessages).toHaveLength(2);
    expect(persistedMessages[1].role).toBe('assistant');
    expect(persistedMessages[1].parameterSnapshot).toEqual({
      systemPrompt: 'system default',
      temperature: 0.3,
      topP: 1,
      maxTokens: 4096
    });

    const requestLog = await prisma.modelRequestLog.findFirst({
      where: {
        conversationId: conversation.id
      }
    });

    expect(requestLog?.requestStatus).toBe('success');
    expect(requestLog?.userId).toBe(user.id);
  });

  it('streams the user message, assistant deltas, and final persisted assistant message', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        providerStreamResponse([
          'data: {"choices":[{"delta":{"content":"流式"}}]}\n\n',
          'data: {"choices":[{"delta":{"content":"回复"}}]}\n\n',
          'data: [DONE]\n\n'
        ])
      )
    );

    const user = await prisma.user.create({
      data: {
        email: 'route-message-stream@test.com',
        passwordHash: 'hashed-password'
      }
    });
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: user.id,
      email: user.email
    });

    const model = await seedModelInfo(
      'agnes:agnes-2.0-flash',
      'agnes',
      'Agnes',
      'Agnes 2.0 Flash',
      'Agnes Flash'
    );

    const conversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: '流式消息路由',
        modelId: model.id
      }
    });

    const response = await messageRoute.POST(
      new Request(`http://localhost/api/conversations/${conversation.id}/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'text/event-stream'
        },
        body: JSON.stringify({
          content: '请流式回复。',
          stream: true
        })
      }),
      {
        params: Promise.resolve({
          id: conversation.id
        })
      }
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/event-stream');

    const body = await response.text();
    expect(body).toContain('event: user_message');
    expect(body).toContain('event: assistant_delta');
    expect(body).toContain('流式');
    expect(body).toContain('回复');
    expect(body).toContain('event: assistant_done');

    const persistedMessages = await prisma.message.findMany({
      where: {
        conversationId: conversation.id
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    expect(persistedMessages).toHaveLength(2);
    expect(persistedMessages[0].content).toBe('请流式回复。');
    expect(persistedMessages[1].content).toBe('流式回复');
  });
});
