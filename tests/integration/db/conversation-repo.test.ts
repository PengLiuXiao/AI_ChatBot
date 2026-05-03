import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '@prisma/client';

const dbPath = join(tmpdir(), `ai-chatbot-prisma-${process.pid}.db`);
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
        systemPrompt: '',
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
});

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }

  rmSync(dbPath, { force: true });
});

describe('conversation persistence', () => {
  it('keeps sourceConversationId when branching from a root conversation', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'u1@test.com',
        passwordHash: 'hashed-password'
      }
    });

    const rootModel = await seedModelInfo(
      'openai:gpt-4.1',
      'openai',
      'OpenAI',
      'GPT-4.1',
      'GPT-4.1'
    );
    const branchModel = await seedModelInfo(
      'anthropic:claude-sonnet',
      'anthropic',
      'Anthropic',
      'Claude Sonnet',
      'Claude Sonnet'
    );

    const rootConversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: 'Root',
        modelId: rootModel.id
      }
    });

    const branchConversation = await prisma.conversation.create({
      data: {
        userId: user.id,
        title: 'Root · Claude Sonnet',
        modelId: branchModel.id,
        sourceConversationId: rootConversation.id
      }
    });

    const loadedBranch = await prisma.conversation.findUnique({
      where: {
        id: branchConversation.id
      },
      include: {
        sourceConversation: true
      }
    });

    expect(loadedBranch).not.toBeNull();
    expect(loadedBranch?.sourceConversationId).toBe(rootConversation.id);
    expect(loadedBranch?.sourceConversation?.id).toBe(rootConversation.id);
  });
});
