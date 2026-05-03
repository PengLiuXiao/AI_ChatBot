import { randomUUID } from 'node:crypto';

import { Prisma } from '@prisma/client';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getSessionUserFromRequest } from '@/lib/auth/current-user';
import { prisma } from '@/lib/db';
import { branchConversation } from '@/domain/conversation/branch-service';
import { findModelById, isModelConfigured } from '@/modules/model/catalog';
import { findOrCreateModelInfo } from '@/modules/model/model-info';

const branchSchema = z.object({
  newModelId: z.string().trim().min(1)
});

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const user = await getSessionUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = branchSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
    }

    const targetCatalogModel = findModelById(parsed.data.newModelId);

    if (!targetCatalogModel) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    if (!isModelConfigured(targetCatalogModel)) {
      return NextResponse.json({ error: 'MODEL_NOT_CONFIGURED' }, { status: 409 });
    }

    const sourceConversation = await prisma.conversation.findUnique({
      where: {
        id
      },
      include: {
        messages: {
          orderBy: {
            createdAt: 'asc'
          }
        }
      }
    });
    const newModel = await findOrCreateModelInfo(prisma, parsed.data.newModelId);

    if (!sourceConversation || !newModel) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    if (sourceConversation.userId !== user.id) {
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
            parameterSnapshot:
              message.parameterSnapshot === null
                ? Prisma.JsonNull
                : (message.parameterSnapshot as Prisma.InputJsonValue)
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
