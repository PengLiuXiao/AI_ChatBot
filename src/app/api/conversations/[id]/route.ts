import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db';

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const userId = new URL(request.url).searchParams.get('userId')?.trim();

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

  if (userId && conversation.userId !== userId) {
    return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
  }

  return NextResponse.json(conversation, { status: 200 });
}
