import { randomUUID } from 'node:crypto';

import { NextResponse } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db';
import { branchConversation } from '@/domain/conversation/branch-service';

const branchSchema = z.object({
  newModelId: z.string().trim().min(1)
});

type RouteContext = {
  params: {
    id: string;
  };
};

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const body = await request.json();
    const parsed = branchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
    }

    const [sourceConversation, newModel] = await Promise.all([
      prisma.conversation.findUnique({
        where: {
          id: params.id
        },
        include: {
          messages: {
            orderBy: {
              createdAt: 'asc'
            }
          }
        }
      }),
      prisma.modelInfo.findUnique({
        where: {
          id: parsed.data.newModelId
        }
      })
    ]);

    if (!sourceConversation || !newModel) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const branch = branchConversation(
      {
        id: sourceConversation.id,
        title: sourceConversation.title,
        messages: sourceConversation.messages.map((message) => ({
          id: message.id,
          role: message.role,
          content: message.content
        }))
      },
      newModel.id,
      newModel.shortName
    );

    const created = await prisma.$transaction(async (tx) => {
      const conversation = await tx.conversation.create({
        data: {
          title: branch.newConversation.title,
          modelId: branch.newConversation.modelId,
          userId: sourceConversation.userId,
          sourceConversationId: branch.newConversation.sourceConversationId
        }
      });

      const copiedMessages: Array<{
        id: string;
        conversationId: string;
        role: 'system' | 'user' | 'assistant';
        content: string;
        modelId: string;
        status: 'complete' | 'error';
        parameterSnapshot: unknown;
      }> = [];

      for (const message of sourceConversation.messages) {
        const copiedMessage = await tx.message.create({
          data: {
            id: randomUUID(),
            conversationId: conversation.id,
            role: message.role,
            content: message.content,
            modelId: message.modelId,
            status: message.status,
            parameterSnapshot: message.parameterSnapshot
          }
        });

        copiedMessages.push(copiedMessage);
      }

      return {
        conversation,
        messages: copiedMessages
      };
    });

    return NextResponse.json(
      {
        conversation: created.conversation,
        messages: created.messages
      },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
