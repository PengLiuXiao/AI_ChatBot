import type { PrismaClient, Message, ModelRequestLog, Conversation } from '@prisma/client';

import { mergeParameters, type ParameterSnapshot } from '@/lib/parameters';

export type SendMessageGatewayInput = {
  conversationId: string;
  userId: string;
  modelId: string;
  providerId: string;
  content: string;
  parameterSnapshot: ParameterSnapshot;
  userMessageId: string;
};

export type SendMessageGatewayResult = {
  content: string;
};

export type SendMessageGateway = {
  generate(input: SendMessageGatewayInput): Promise<SendMessageGatewayResult>;
  stream?(input: SendMessageGatewayInput): AsyncIterable<string>;
};

export type SendMessageInput = {
  conversationId: string;
  content: string;
  parameters?: Partial<ParameterSnapshot>;
};

export class ConversationNotFoundError extends Error {
  constructor(conversationId: string) {
    super(`CONVERSATION_NOT_FOUND: ${conversationId}`);
    this.name = 'ConversationNotFoundError';
  }
}

export class ModelNotFoundError extends Error {
  constructor(conversationId: string) {
    super(`MODEL_NOT_FOUND_FOR_CONVERSATION: ${conversationId}`);
    this.name = 'ModelNotFoundError';
  }
}

export type SendMessageDependencies = {
  prisma?: PrismaClient;
  gateway?: SendMessageGateway;
};

export type SendMessageResult = {
  conversation: Conversation;
  userMessage: Message;
  assistantMessage: Message;
  requestLog: ModelRequestLog;
  parameterSnapshot: ParameterSnapshot;
};

export type SendMessageStreamEvent =
  | {
      type: 'user_message';
      message: Message;
      parameterSnapshot: ParameterSnapshot;
    }
  | {
      type: 'assistant_delta';
      delta: string;
    }
  | {
      type: 'assistant_done';
      conversation: Conversation;
      message: Message;
      requestLog: ModelRequestLog;
      parameterSnapshot: ParameterSnapshot;
    };

const defaultGateway: SendMessageGateway = {
  async generate(input) {
    return {
      content: `Assistant reply for ${input.modelId}: ${input.content}`
    };
  }
};

export async function sendMessage(
  input: SendMessageInput,
  deps: SendMessageDependencies = {}
): Promise<SendMessageResult> {
  const db = deps.prisma ?? (await import('@/lib/db')).prisma;
  const gateway = deps.gateway ?? defaultGateway;

  const conversation = await db.conversation.findUnique({
    where: {
      id: input.conversationId
    },
    include: {
      model: true
    }
  });

  if (!conversation) {
    throw new ConversationNotFoundError(input.conversationId);
  }

  if (!conversation.model) {
    throw new ModelNotFoundError(input.conversationId);
  }

  const parameterSnapshot = mergeParameters(
    conversation.model.defaultParameters as ParameterSnapshot,
    input.parameters ?? {}
  );

  const userMessage = await db.message.create({
    data: {
      conversationId: conversation.id,
      role: 'user',
      content: input.content,
      modelId: conversation.modelId,
      status: 'complete'
    }
  });

  const startedAt = Date.now();

  try {
    const gatewayResult = await gateway.generate({
      conversationId: conversation.id,
      userId: conversation.userId,
      modelId: conversation.modelId,
      providerId: conversation.model.providerId,
      content: input.content,
      parameterSnapshot,
      userMessageId: userMessage.id
    });

    const [assistantMessage, requestLog, updatedConversation] = await db.$transaction([
      db.message.create({
        data: {
          conversationId: conversation.id,
          role: 'assistant',
          content: gatewayResult.content,
          modelId: conversation.modelId,
          status: 'complete',
          parameterSnapshot
        }
      }),
      db.modelRequestLog.create({
        data: {
          userId: conversation.userId,
          conversationId: conversation.id,
          modelId: conversation.modelId,
          providerId: conversation.model.providerId,
          requestStatus: 'success',
          latencyMs: Math.max(0, Date.now() - startedAt)
        }
      }),
      db.conversation.update({
        where: {
          id: conversation.id
        },
        data: {
          title: conversation.title
        }
      })
    ]);

    return {
      conversation: updatedConversation,
      userMessage,
      assistantMessage,
      requestLog,
      parameterSnapshot
    };
  } catch (error) {
    await db.modelRequestLog.create({
      data: {
        userId: conversation.userId,
        conversationId: conversation.id,
        modelId: conversation.modelId,
        providerId: conversation.model.providerId,
        requestStatus: 'error',
        latencyMs: Math.max(0, Date.now() - startedAt),
        errorCode:
          error instanceof Error && error.name
            ? error.name
            : 'GATEWAY_ERROR'
      }
    });

    throw error;
  }
}

export async function* sendMessageStream(
  input: SendMessageInput,
  deps: SendMessageDependencies = {}
): AsyncGenerator<SendMessageStreamEvent> {
  const db = deps.prisma ?? (await import('@/lib/db')).prisma;
  const gateway = deps.gateway ?? defaultGateway;

  const conversation = await db.conversation.findUnique({
    where: {
      id: input.conversationId
    },
    include: {
      model: true
    }
  });

  if (!conversation) {
    throw new ConversationNotFoundError(input.conversationId);
  }

  if (!conversation.model) {
    throw new ModelNotFoundError(input.conversationId);
  }

  const parameterSnapshot = mergeParameters(
    conversation.model.defaultParameters as ParameterSnapshot,
    input.parameters ?? {}
  );

  const userMessage = await db.message.create({
    data: {
      conversationId: conversation.id,
      role: 'user',
      content: input.content,
      modelId: conversation.modelId,
      status: 'complete'
    }
  });

  yield {
    type: 'user_message',
    message: userMessage,
    parameterSnapshot
  };

  const startedAt = Date.now();
  let assistantContent = '';

  try {
    if (gateway.stream) {
      for await (const delta of gateway.stream({
        conversationId: conversation.id,
        userId: conversation.userId,
        modelId: conversation.modelId,
        providerId: conversation.model.providerId,
        content: input.content,
        parameterSnapshot,
        userMessageId: userMessage.id
      })) {
        assistantContent += delta;
        yield {
          type: 'assistant_delta',
          delta
        };
      }
    } else {
      const gatewayResult = await gateway.generate({
        conversationId: conversation.id,
        userId: conversation.userId,
        modelId: conversation.modelId,
        providerId: conversation.model.providerId,
        content: input.content,
        parameterSnapshot,
        userMessageId: userMessage.id
      });

      assistantContent = gatewayResult.content;

      if (assistantContent) {
        yield {
          type: 'assistant_delta',
          delta: assistantContent
        };
      }
    }

    const [assistantMessage, requestLog, updatedConversation] = await db.$transaction([
      db.message.create({
        data: {
          conversationId: conversation.id,
          role: 'assistant',
          content: assistantContent,
          modelId: conversation.modelId,
          status: 'complete',
          parameterSnapshot
        }
      }),
      db.modelRequestLog.create({
        data: {
          userId: conversation.userId,
          conversationId: conversation.id,
          modelId: conversation.modelId,
          providerId: conversation.model.providerId,
          requestStatus: 'success',
          latencyMs: Math.max(0, Date.now() - startedAt)
        }
      }),
      db.conversation.update({
        where: {
          id: conversation.id
        },
        data: {
          title: conversation.title
        }
      })
    ]);

    yield {
      type: 'assistant_done',
      conversation: updatedConversation,
      message: assistantMessage,
      requestLog,
      parameterSnapshot
    };
  } catch (error) {
    await db.modelRequestLog.create({
      data: {
        userId: conversation.userId,
        conversationId: conversation.id,
        modelId: conversation.modelId,
        providerId: conversation.model.providerId,
        requestStatus: 'error',
        latencyMs: Math.max(0, Date.now() - startedAt),
        errorCode:
          error instanceof Error && error.name
            ? error.name
            : 'GATEWAY_ERROR'
      }
    });

    throw error;
  }
}
