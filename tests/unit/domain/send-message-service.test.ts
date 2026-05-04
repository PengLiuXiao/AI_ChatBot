import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '@prisma/client';

import { sendMessage } from '@/domain/message/send-message-service';

const dbPath = join(tmpdir(), `ai-chatbot-send-message-${process.pid}.db`);
const databaseUrl = `file:${dbPath}`;

let prisma: PrismaClient;

async function seedModelInfo(
  id: string,
  providerId: string,
  providerName: string,
  displayName: string,
  shortName: string
) {
  return prisma.modelInfo.create({
    data: {
      id,
      providerId,
      providerName,
      modelKey: id.split(':').pop() ?? id,
      displayName,
      shortName,
      description: `${displayName} model`,
      defaultParameters: {
        systemPrompt: 'default system prompt',
        temperature: 0.7,
        topP: 1,
        maxTokens: 2048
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
});

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }

  rmSync(dbPath, { force: true });
});

describe('sendMessage', () => {
  it('saves the assistant snapshot and request log', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'sender@test.com',
        passwordHash: 'hashed-password'
      }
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
        title: '测试会话',
        modelId: model.id
      }
    });

    const gatewayCalls: Array<unknown> = [];

    const result = await sendMessage(
      {
        conversationId: conversation.id,
        content: '你好，给我一个摘要。',
        parameters: {
          temperature: 0.2
        }
      },
      {
        prisma,
        gateway: {
          async generate(input) {
            gatewayCalls.push(input);

            return {
              content: 'assistant reply'
            };
          }
        }
      }
    );

    expect(result.assistantMessage.parameterSnapshot).toEqual({
      systemPrompt: 'default system prompt',
      temperature: 0.2,
      topP: 1,
      maxTokens: 2048
    });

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
      systemPrompt: 'default system prompt',
      temperature: 0.2,
      topP: 1,
      maxTokens: 2048
    });

    const requestLog = await prisma.modelRequestLog.findFirst({
      where: {
        conversationId: conversation.id
      }
    });

    expect(requestLog).not.toBeNull();
    expect(requestLog?.requestStatus).toBe('success');
    expect(requestLog?.providerId).toBe('openai');
    expect(requestLog?.modelId).toBe(model.id);
    expect(requestLog?.userId).toBe(user.id);
    expect(requestLog?.latencyMs).toBeGreaterThanOrEqual(0);
    expect(gatewayCalls).toHaveLength(1);
  });
});
