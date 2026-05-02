import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getSessionUserFromRequest } from '@/lib/auth/current-user';
import { prisma } from '@/lib/db';
import { findModelById, isModelConfigured } from '@/modules/model/catalog';
import { findOrCreateModelInfo } from '@/modules/model/model-info';

const createConversationSchema = z.object({
  title: z.string().trim().min(1),
  modelId: z.string().trim().min(1)
});

export async function GET(request: Request) {
  try {
    const user = await getSessionUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const conversations = await prisma.conversation.findMany({
      where: {
        userId: user.id
      },
      orderBy: [
        {
          isPinned: 'desc'
        },
        {
          updatedAt: 'desc'
        }
      ]
    });
    const availableConversations = conversations.filter((conversation) => {
      const catalogModel = findModelById(conversation.modelId);

      return catalogModel ? isModelConfigured(catalogModel) : false;
    });

    return NextResponse.json(availableConversations, { status: 200 });
  } catch (error) {
    console.error('[api/conversations] failed to load conversations', error);

    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const sessionUser = await getSessionUserFromRequest(request);

    if (!sessionUser) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createConversationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
    }

    const [user, model] = await Promise.all([
      prisma.user.findUnique({
        where: {
          id: sessionUser.id
        }
      }),
      findOrCreateModelInfo(prisma, parsed.data.modelId)
    ]);

    if (!user || !model) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const conversation = await prisma.conversation.create({
        data: {
          title: parsed.data.title,
          modelId: parsed.data.modelId,
          userId: sessionUser.id
        }
      });

    return NextResponse.json(conversation, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
