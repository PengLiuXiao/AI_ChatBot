import { z } from 'zod';
import { NextResponse } from 'next/server';

import { getSessionUserFromRequest } from '@/lib/auth/current-user';
import { prisma } from '@/lib/db';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

const updateConversationSchema = z
  .object({
    title: z.string().trim().min(1).optional(),
    isPinned: z.boolean().optional()
  })
  .refine((value) => value.title !== undefined || value.isPinned !== undefined, {
    message: 'At least one field is required.'
  });

async function findConversationTreeIds(rootId: string, userId: string) {
  const collectedIds = [rootId];
  let frontier = [rootId];

  while (frontier.length > 0) {
    const children = await prisma.conversation.findMany({
      where: {
        userId,
        sourceConversationId: {
          in: frontier
        }
      },
      select: {
        id: true
      }
    });

    frontier = children.map((child) => child.id);

    if (frontier.length === 0) {
      break;
    }

    collectedIds.push(...frontier);
  }

  return collectedIds;
}

export async function GET(request: Request, { params }: RouteContext) {
  try {
    const user = await getSessionUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { id } = await params;

    const conversation = await prisma.conversation.findUnique({
      where: {
        id
      },
      include: {
        model: true,
        sourceConversation: true,
        messages: {
          orderBy: {
            createdAt: 'asc'
          }
        }
      }
    });

    if (!conversation) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    if (conversation.userId !== user.id) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    return NextResponse.json(conversation, { status: 200 });
  } catch (error) {
    console.error('[api/conversations/[id]] failed to load conversation', error);

    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  try {
    const user = await getSessionUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = updateConversationSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
    }

    const { id } = await params;
    const conversation = await prisma.conversation.findUnique({
      where: {
        id
      }
    });

    if (!conversation || conversation.userId !== user.id) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const nextTitle = parsed.data.title?.trim();
    const updatedConversation = await prisma.conversation.update({
      where: {
        id
      },
      data: {
        ...(nextTitle ? { title: nextTitle } : {}),
        ...(parsed.data.isPinned !== undefined ? { isPinned: parsed.data.isPinned } : {})
      }
    });

    return NextResponse.json(updatedConversation, { status: 200 });
  } catch (error) {
    console.error('[api/conversations/[id]] failed to update conversation', error);

    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: RouteContext) {
  try {
    const user = await getSessionUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { id } = await params;
    const conversation = await prisma.conversation.findUnique({
      where: {
        id
      }
    });

    if (!conversation || conversation.userId !== user.id) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const deletedIds = await findConversationTreeIds(id, user.id);
    const result = await prisma.conversation.deleteMany({
      where: {
        userId: user.id,
        id: {
          in: deletedIds
        }
      }
    });

    return NextResponse.json(
      {
        deletedIds,
        deletedCount: result.count
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[api/conversations/[id]] failed to delete conversation tree', error);

    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
