import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { buildPrismaClientOptions, normalizeSqliteDatabaseUrl } from '@/lib/db';

describe('normalizeSqliteDatabaseUrl', () => {
  const prismaDir = path.resolve(process.cwd(), 'prisma');
  const workspaceRoot = process.cwd();

  it('keeps the legacy file:./prisma/dev.db path pointing at the root prisma folder', () => {
    expect(normalizeSqliteDatabaseUrl('file:./prisma/dev.db')).toBe(
      `file:${path.join(workspaceRoot, 'prisma/dev.db')}`
    );
  });

  it('resolves file:./dev.db relative to the prisma schema directory', () => {
    expect(normalizeSqliteDatabaseUrl('file:./dev.db')).toBe(
      `file:${path.join(prismaDir, 'dev.db')}`
    );
  });

  it('keeps absolute sqlite file urls unchanged', () => {
    const absolutePath = path.join(prismaDir, 'prisma/dev.db');

    expect(normalizeSqliteDatabaseUrl(`file:${absolutePath}`)).toBe(
      `file:${absolutePath}`
    );
  });

  it('keeps non-sqlite urls unchanged', () => {
    expect(normalizeSqliteDatabaseUrl('postgresql://localhost:5432/ai-chatbot')).toBe(
      'postgresql://localhost:5432/ai-chatbot'
    );
  });

  it('keeps special sqlite urls unchanged', () => {
    expect(normalizeSqliteDatabaseUrl('file:memory')).toBe('file:memory');
    expect(normalizeSqliteDatabaseUrl('file::memory:')).toBe('file::memory:');
  });

  it('builds Prisma client options with the normalized datasource url', () => {
    expect(buildPrismaClientOptions('file:./prisma/dev.db')).toEqual({
      datasources: {
        db: {
          url: `file:${path.join(workspaceRoot, 'prisma/dev.db')}`
        }
      }
    });
  });
});
