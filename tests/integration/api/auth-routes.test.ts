import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { PrismaClient } from '@prisma/client';

import { SESSION_COOKIE_NAME } from '@/lib/auth/session';

const dbPath = join(tmpdir(), `ai-chatbot-auth-${process.pid}.db`);
const databaseUrl = `file:${dbPath}`;

let prisma: PrismaClient;
let registerRoute: typeof import('@/app/api/auth/register/route');
let loginRoute: typeof import('@/app/api/auth/login/route');
let logoutRoute: typeof import('@/app/api/auth/logout/route');
let sessionRoute: typeof import('@/app/api/auth/session/route');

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
    CREATE TABLE IF NOT EXISTS "Session" (
      "id" TEXT NOT NULL PRIMARY KEY,
      "userId" TEXT NOT NULL,
      "token" TEXT NOT NULL UNIQUE,
      "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
    );
  `);

  [registerRoute, loginRoute, logoutRoute, sessionRoute] = await Promise.all([
    import('@/app/api/auth/register/route'),
    import('@/app/api/auth/login/route'),
    import('@/app/api/auth/logout/route'),
    import('@/app/api/auth/session/route')
  ]);
});

afterAll(async () => {
  if (prisma) {
    await prisma.$disconnect();
  }

  rmSync(dbPath, { force: true });
});

describe('auth routes', () => {
  it('registers, logs in, and sets the session cookie', async () => {
    const registerResponse = await registerRoute.POST(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          email: 'alice@example.com',
          password: 'password123'
        })
      })
    );

    expect(registerResponse.status).toBe(201);

    const storedUser = await prisma.user.findUnique({
      where: {
        email: 'alice@example.com'
      }
    });

    expect(storedUser).not.toBeNull();
    expect(storedUser?.passwordHash).toContain(':');
    expect(storedUser?.passwordHash).not.toBe('password123');

    const loginResponse = await loginRoute.POST(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          email: 'alice@example.com',
          password: 'password123'
        })
      })
    );

    expect(loginResponse.status).toBe(200);

    const setCookie = loginResponse.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain(SESSION_COOKIE_NAME);

    const session = await prisma.session.findFirst();

    expect(session).not.toBeNull();
    expect(session?.token).toBeTruthy();
    expect(await prisma.session.count()).toBe(1);
  });

  it('rejects duplicate emails with EMAIL_EXISTS', async () => {
    await prisma.user.create({
      data: {
        email: 'dup@example.com',
        passwordHash: 'salt:hash'
      }
    });

    const response = await registerRoute.POST(
      new Request('http://localhost/api/auth/register', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          email: 'dup@example.com',
          password: 'password123'
        })
      })
    );

    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toMatchObject({
      error: 'EMAIL_EXISTS'
    });
  });

  it('logs out and clears the session cookie', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'logout@example.com',
        passwordHash: 'salt:hash'
      }
    });

    const session = await prisma.session.create({
      data: {
        userId: user.id,
        token: 'session-token-to-clear'
      }
    });

    const response = await logoutRoute.POST(
      new Request('http://localhost/api/auth/logout', {
        method: 'POST',
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(session.token)}`
        }
      })
    );

    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie') ?? '').toContain(SESSION_COOKIE_NAME);
    expect(await prisma.session.findUnique({ where: { token: session.token } })).toBeNull();
  });

  it('returns the current session user when the cookie is valid', async () => {
    const user = await prisma.user.create({
      data: {
        email: 'session@example.com',
        passwordHash: 'salt:hash'
      }
    });

    const session = await prisma.session.create({
      data: {
        userId: user.id,
        token: 'valid-session-token'
      }
    });

    const response = await sessionRoute.GET(
      new Request('http://localhost/api/auth/session', {
        headers: {
          cookie: `${SESSION_COOKIE_NAME}=${encodeURIComponent(session.token)}`
        }
      })
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      user: {
        id: user.id,
        email: user.email
      }
    });
  });

  it('returns 401 when no session cookie is present', async () => {
    const response = await sessionRoute.GET(
      new Request('http://localhost/api/auth/session')
    );

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: 'UNAUTHORIZED'
    });
  });
});
