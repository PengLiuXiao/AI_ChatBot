import path from 'node:path';

import { PrismaClient } from '@prisma/client';

const WORKSPACE_ROOT = process.cwd();
const PRISMA_SCHEMA_DIR = path.resolve(process.cwd(), 'prisma');

function isAbsoluteFilesystemPath(filePath: string) {
  return path.isAbsolute(filePath) || /^[A-Za-z]:[\\/]/.test(filePath);
}

export function normalizeSqliteDatabaseUrl(databaseUrl: string) {
  if (!databaseUrl.startsWith('file:')) {
    return databaseUrl;
  }

  const sqliteLocation = databaseUrl.slice('file:'.length);

  if (
    !sqliteLocation ||
    sqliteLocation === 'memory' ||
    sqliteLocation === ':memory:' ||
    sqliteLocation.startsWith('mode=')
  ) {
    return databaseUrl;
  }

  const searchIndex = sqliteLocation.indexOf('?');
  const filePath =
    searchIndex === -1
      ? sqliteLocation
      : sqliteLocation.slice(0, searchIndex);
  const search = searchIndex === -1 ? '' : sqliteLocation.slice(searchIndex);

  if (!filePath || isAbsoluteFilesystemPath(filePath)) {
    return databaseUrl;
  }

  if (filePath.startsWith('./prisma/') || filePath.startsWith('prisma/')) {
    const normalizedProjectRelativePath = filePath.startsWith('./')
      ? filePath.slice(2)
      : filePath;

    return `file:${path.resolve(WORKSPACE_ROOT, normalizedProjectRelativePath)}${search}`;
  }

  return `file:${path.resolve(PRISMA_SCHEMA_DIR, filePath)}${search}`;
}

export function getPrismaDatasourceUrl(
  databaseUrl: string | undefined = process.env.DATABASE_URL
) {
  if (!databaseUrl) {
    return undefined;
  }

  return normalizeSqliteDatabaseUrl(databaseUrl);
}

export function buildPrismaClientOptions(
  databaseUrl: string | undefined = process.env.DATABASE_URL
) {
  const datasourceUrl = getPrismaDatasourceUrl(databaseUrl);

  if (!datasourceUrl) {
    return undefined;
  }

  return {
    datasources: {
      db: {
        url: datasourceUrl
      }
    }
  };
}

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const prismaClientOptions = buildPrismaClientOptions();

export const prisma =
  globalForPrisma.prisma ?? new PrismaClient(prismaClientOptions);

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
