import { cookies } from 'next/headers';

import { prisma } from '@/lib/db';

import {
  readSessionTokenFromCookieHeader,
  SESSION_COOKIE_NAME
} from './session';

export type SessionUser = {
  id: string;
  email: string;
};

function toSessionUser(
  user: {
    id: string;
    email: string;
  } | null
): SessionUser | null {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email
  };
}

async function findSessionUserByToken(token: string | null): Promise<SessionUser | null> {
  if (!token) {
    return null;
  }

  const session = await prisma.session.findUnique({
    where: {
      token
    },
    include: {
      user: {
        select: {
          id: true,
          email: true
        }
      }
    }
  });

  return toSessionUser(session?.user ?? null);
}

export async function getSessionUserFromRequest(
  request: Pick<Request, 'headers'>
): Promise<SessionUser | null> {
  const token = readSessionTokenFromCookieHeader(request.headers.get('cookie'));

  return findSessionUserByToken(token);
}

export async function getSessionUserFromCookies(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value ?? null;

  return findSessionUserByToken(token);
}
