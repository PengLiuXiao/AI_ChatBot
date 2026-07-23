import { NextResponse } from 'next/server';
import { z } from 'zod';

import { getSessionUserFromRequest } from '@/lib/auth/current-user';
import { prisma } from '@/lib/db';
import { mergeParameters, type ParameterSnapshot } from '@/lib/parameters';
import { sendMessage, sendMessageStream } from '@/domain/message/send-message-service';
import { HttpSendMessageGateway } from '@/modules/gateway/http-gateway';
import { findModelById, isModelConfigured } from '@/modules/model/catalog';

const messageSchema = z.object({
  content: z.string().trim().min(1),
  stream: z.boolean().optional(),
  parameters: z
    .object({
      systemPrompt: z.string(),
      temperature: z.number(),
      topP: z.number(),
      maxTokens: z.number().int()
    })
    .partial()
    .optional()
});

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

function mapGatewayErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error) {
    const code = String((error as { code: unknown }).code);
    if (code === 'TIMEOUT' || code === 'MODEL_TIMEOUT') {
      return 'MODEL_TIMEOUT';
    }
    if (code.startsWith('MODEL_') || code.startsWith('HTTP_')) {
      return code;
    }
  }

  if (error instanceof Error) {
    if (/timeout/i.test(error.message)) {
      return 'MODEL_TIMEOUT';
    }
    if (/ENOTFOUND/i.test(error.message)) {
      return 'MODEL_DNS_ERROR';
    }
    if (error.message.startsWith('HTTP_')) {
      return error.message;
    }
  }

  return 'MODEL_UNAVAILABLE';
}

const encoder = new TextEncoder();

function encodeSse(event: string, data: unknown) {
  return encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

function toWorkspaceMessage(message: { id: string; role: string; content: string }) {
  return {
    id: message.id,
    role: message.role,
    content: message.content
  };
}

export async function POST(request: Request, { params }: RouteContext) {
  try {
    const user = await getSessionUserFromRequest(request);

    if (!user) {
      return NextResponse.json({ error: 'UNAUTHORIZED' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = messageSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: 'INVALID_INPUT' }, { status: 400 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: {
        id
      },
      include: {
        model: true
      }
    });

    if (!conversation || !conversation.model) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    if (conversation.userId !== user.id) {
      return NextResponse.json({ error: 'NOT_FOUND' }, { status: 404 });
    }

    const catalogModel = findModelById(conversation.modelId);

    if (catalogModel && !isModelConfigured(catalogModel)) {
      return NextResponse.json({ error: 'MODEL_NOT_CONFIGURED' }, { status: 409 });
    }

    const parameterSnapshot = mergeParameters(
      conversation.model.defaultParameters as ParameterSnapshot,
      parsed.data.parameters ?? {}
    );

    const shouldStream =
      parsed.data.stream === true ||
      request.headers.get('accept')?.includes('text/event-stream') === true;

    if (shouldStream) {
      const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
          try {
            for await (const event of sendMessageStream(
              {
                conversationId: conversation.id,
                content: parsed.data.content,
                parameters: parameterSnapshot
              },
              {
                prisma,
                gateway: new HttpSendMessageGateway(prisma)
              }
            )) {
              if (event.type === 'user_message') {
                controller.enqueue(
                  encodeSse('user_message', {
                    message: toWorkspaceMessage(event.message)
                  })
                );
                continue;
              }

              if (event.type === 'assistant_delta') {
                controller.enqueue(
                  encodeSse('assistant_delta', {
                    delta: event.delta
                  })
                );
                continue;
              }

              controller.enqueue(
                encodeSse('assistant_done', {
                  message: toWorkspaceMessage(event.message)
                })
              );
            }
          } catch (error) {
            controller.enqueue(
              encodeSse('error', {
                error: mapGatewayErrorCode(error)
              })
            );
          } finally {
            controller.close();
          }
        }
      });

      return new Response(stream, {
        status: 200,
        headers: {
          'content-type': 'text/event-stream; charset=utf-8',
          'cache-control': 'no-cache, no-transform',
          connection: 'keep-alive'
        }
      });
    }

    let result;
    try {
      result = await sendMessage(
        {
          conversationId: conversation.id,
          content: parsed.data.content,
          parameters: parameterSnapshot
        },
        {
          prisma,
          gateway: new HttpSendMessageGateway(prisma)
        }
      );
    } catch (error) {
      const mappedCode = mapGatewayErrorCode(error);
      return NextResponse.json({ error: mappedCode }, { status: 503 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'INTERNAL_SERVER_ERROR' }, { status: 500 });
  }
}
