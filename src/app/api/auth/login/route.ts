import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { z } from 'zod';

import { prisma } from '@/lib/db';
import {
  buildSessionCookie,
  generateSessionToken
} from '@/lib/auth/session';
import { verifyPassword } from '@/lib/auth/password';

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1)
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase();
    const user = await prisma.user.findUnique({
      where: {
        email
      }
    });

    if (!user) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    const passwordMatches = await verifyPassword(
      parsed.data.password,
      user.passwordHash
    );

    if (!passwordMatches) {
      return NextResponse.json({ error: 'INVALID_CREDENTIALS' }, { status: 401 });
    }

    const sessionToken = generateSessionToken();

    await prisma.$transaction([
      prisma.session.create({
        data: {
          userId: user.id,
          token: sessionToken
        }
      }),
      prisma.user.update({
        where: {
          id: user.id
        },
        data: {
          lastLoginAt: new Date()
        }
      })
    ]);

    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email
      }
    });

    response.cookies.set(buildSessionCookie(sessionToken));

    return response;
  } catch (error) {
    console.error('[api/auth/login] failed to log in', error);

    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
    }

    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
