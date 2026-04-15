import { NextResponse } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db';

const createConversationSchema = z.object({
  title: z.string().trim().min(1),
  modelId: z.string().trim().min(1),
  userId: z.string().trim().min(1)
});

export async function GET(request: Request) {
  const userId = new URL(request.url).searchParams.get('userId')?.trim();

  const conversations = await prisma.conversation.findMany({
    where: userId
      ? {
          userId
        }
      : undefined,
    orderBy: {
      updatedAt: 'desc'
    }
  });

  return NextResponse.json(conversations, { status: 200 });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createConversationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
    }

    const [user, model] = await Promise.all([
      prisma.user.findUnique({
        where: {
          id: parsed.data.userId
        }
      }),
      prisma.modelInfo.findUnique({
        where: {
          id: parsed.data.modelId
        }
      })
    ]);

    if (!user || !model) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const conversation = await prisma.conversation.create({
      data: {
        title: parsed.data.title,
        modelId: parsed.data.modelId,
        userId: parsed.data.userId
      }
    });

    return NextResponse.json(conversation, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
