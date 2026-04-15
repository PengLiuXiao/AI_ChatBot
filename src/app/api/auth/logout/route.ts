import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db';
import {
  buildClearedSessionCookie,
  readSessionTokenFromCookieHeader
} from '@/lib/auth/session';

export async function POST(request: Request) {
  const sessionToken = readSessionTokenFromCookieHeader(
    request.headers.get('cookie')
  );

  if (sessionToken) {
    await prisma.session.deleteMany({
      where: {
        token: sessionToken
      }
    });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(buildClearedSessionCookie());

  return response;
}
