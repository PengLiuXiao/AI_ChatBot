import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { Prisma, type PrismaClient } from '@prisma/client';

const mockGetSessionUserFromRequest = vi.fn();

vi.mock('@/lib/auth/current-user', () => ({
  getSessionUserFromRequest: (...args: unknown[]) => mockGetSessionUserFromRequest(...args)
}));

const dbPath = join(tmpdir(), `ai-chatbot-branch-route-${process.pid}.db`);
const databaseUrl = `file:${dbPath}`;

let prisma: PrismaClient;
let branchRoute: typeof import('@/app/api/conversations/[id]/branch/route');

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

  branchRoute = await import('@/app/api/conversations/[id]/branch/route');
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
});

describe('/api/conversations/[id]/branch', () => {
  it('returns MODEL_NOT_CONFIGURED when the target model is unavailable in the current env', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'branch-route-unconfigured@test.com',
        passwordHash: 'hashed-password'
      }
    });
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: user.id,
      email: user.email
    });

    const rootModel = await seedModelInfo(
      'openai:gpt-4.1',
      'openai',
      'OpenAI',
      'GPT-4.1',
      'GPT-4.1'
    );
    await seedModelInfo(
      'anthropic:claude-sonnet',
      'anthropic',
      'Anthropic',
      'Claude Sonnet',
      'Claude Sonnet'
    );

    const sourceConversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: '未配置模型分支',
        modelId: rootModel.id
      }
    });

    const response = await branchRoute.POST(
      new Request(`http://localhost/api/conversations/${sourceConversation.id}/branch`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          newModelId: 'anthropic:claude-sonnet'
        })
      }),
      {
        params: Promise.resolve({
          id: sourceConversation.id
        })
      }
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: 'MODEL_NOT_CONFIGURED'
    });

    const derivedConversations = await prisma.conversation.findMany({
      where: {
        sourceConversationId: sourceConversation.id
      }
    });

    expect(derivedConversations).toHaveLength(0);
  });

  it('creates a branched conversation with copied history and sourceConversationId', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-key');

    const user = await prisma.user.create({
      data: {
        email: 'branch-route@test.com',
        passwordHash: 'hashed-password'
      }
    });
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: user.id,
      email: user.email
    });

    const rootModel = await seedModelInfo(
      'agnes:agnes-2.0-flash',
      'agnes',
      'Agnes',
      'Agnes 2.0 Flash',
      'Agnes Flash'
    );
    const branchModel = await seedModelInfo(
      'agnes:agnes-2.0-flash-branch',
      'agnes',
      'Agnes',
      'Agnes 2.0 Flash (Branch)',
      'Agnes Flash'
    );

    const sourceConversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: '源会话',
        modelId: rootModel.id
      }
    });

    await prisma.message.createMany({
      data: [
        {
          id: 'message-user-1',
          conversationId: sourceConversation.id,
          role: 'user',
          content: '第一条消息',
          modelId: rootModel.id,
          status: 'complete',
          parameterSnapshot: Prisma.JsonNull
        },
        {
          id: 'message-assistant-1',
          conversationId: sourceConversation.id,
          role: 'assistant',
          content: '第一条回复',
          modelId: rootModel.id,
          status: 'complete',
          parameterSnapshot: {
            systemPrompt: 'system default',
            temperature: 0.7,
            topP: 1,
            maxTokens: 4096
          }
        }
      ]
    });

    const response = await branchRoute.POST(
      new Request(`http://localhost/api/conversations/${sourceConversation.id}/branch`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          newModelId: branchModel.id
        })
      }),
      {
        params: Promise.resolve({
          id: sourceConversation.id
        })
      }
    );

    expect(response.status).toBe(201);

    const body = await response.json();
    expect(body.conversation.sourceConversationId).toBe(sourceConversation.id);
    expect(body.conversation.modelId).toBe(branchModel.id);

    const branchedConversation = await prisma.conversation.findFirst({
      where: {
        sourceConversationId: sourceConversation.id,
        modelId: branchModel.id
      },
      include: {
        messages: {
          orderBy: {
            createdAt: 'asc'
          }
        }
      }
    });

    expect(branchedConversation).not.toBeNull();
    expect(branchedConversation?.sourceConversationId).toBe(sourceConversation.id);
    expect(branchedConversation?.messages).toHaveLength(2);
    expect(branchedConversation?.messages[0].content).toBe('第一条消息');
    expect(branchedConversation?.messages[1].content).toBe('第一条回复');
    expect(branchedConversation?.messages[1].parameterSnapshot).toEqual({
      systemPrompt: 'system default',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    });
  });

  it('hydrates a configured catalog model into ModelInfo before creating the branch', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-key');

    const user = await prisma.user.create({
      data: {
        email: 'branch-route-hydrate@test.com',
        passwordHash: 'hashed-password'
      }
    });
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: user.id,
      email: user.email
    });

    const rootModel = await seedModelInfo(
      'agnes:agnes-2.0-flash',
      'agnes',
      'Agnes',
      'Agnes 2.0 Flash',
      'Agnes Flash'
    );

    const sourceConversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: '实时切换',
        modelId: rootModel.id
      }
    });

    await prisma.message.deleteMany({
      where: {
        modelId: 'agnes:agnes-2.0-flash'
      }
    });
    await prisma.conversation.deleteMany({
      where: {
        modelId: 'agnes:agnes-2.0-flash'
      }
    });
    await prisma.modelInfo.deleteMany({
      where: {
        id: 'agnes:agnes-2.0-flash'
      }
    });

    const response = await branchRoute.POST(
      new Request(`http://localhost/api/conversations/${sourceConversation.id}/branch`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          newModelId: 'agnes:agnes-2.0-flash'
        })
      }),
      {
        params: Promise.resolve({
          id: sourceConversation.id
        })
      }
    );

    expect(response.status).toBe(201);

    const hydratedModel = await prisma.modelInfo.findUnique({
      where: {
        id: 'agnes:agnes-2.0-flash'
      }
    });

    expect(hydratedModel).toMatchObject({
      id: 'agnes:agnes-2.0-flash',
      providerId: 'agnes',
      displayName: 'Agnes 2.0 Flash'
    });
  });
});
