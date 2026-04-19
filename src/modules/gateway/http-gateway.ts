import { PrismaClient } from '@prisma/client';

import type {
  SendMessageGateway,
  SendMessageGatewayInput,
  SendMessageGatewayResult
} from '@/domain/message/send-message-service';

type ChatMessage = {
  role: 'system' | 'user' | 'assistant';
  content: string;
};

type AnthropicMessage = {
  role: 'user' | 'assistant';
  content: string;
};

type ProviderRequest = {
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown>;
};

type ProviderResponse = {
  content: string;
};

function extractModelKey(modelId: string) {
  return modelId.split(':')[1] ?? modelId;
}

function buildConversationMessages(
  input: SendMessageGatewayInput,
  history: Array<{ role: string; content: string }>
) {
  const messages: ChatMessage[] = [];

  if (input.parameterSnapshot.systemPrompt) {
    messages.push({
      role: 'system',
      content: input.parameterSnapshot.systemPrompt
    });
  }

  for (const message of history) {
    if (message.role === 'user' || message.role === 'assistant') {
      messages.push({
        role: message.role,
        content: message.content
      });
    }
  }

  return messages;
}

function getProviderRequest(
  input: SendMessageGatewayInput,
  messages: ChatMessage[],
  env: NodeJS.ProcessEnv = process.env
): ProviderRequest {
  const modelKey = extractModelKey(input.modelId);

  switch (input.providerId) {
    case 'openai': {
      const apiKey = env.OPENAI_API_KEY || '';

      if (!apiKey) {
        throw new Error('API Key for openai is missing in environment variables.');
      }

      return {
        url: 'https://api.openai.com/v1/chat/completions',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: {
          model: modelKey,
          messages,
          temperature: input.parameterSnapshot.temperature,
          top_p: input.parameterSnapshot.topP,
          max_tokens: input.parameterSnapshot.maxTokens
        }
      };
    }
    case 'anthropic': {
      const apiKey = env.ANTHROPIC_API_KEY || '';

      if (!apiKey) {
        throw new Error('API Key for anthropic is missing in environment variables.');
      }

      const anthropicMessages: AnthropicMessage[] = messages
        .filter((message) => message.role !== 'system')
        .map((message) => ({
          role: message.role as AnthropicMessage['role'],
          content: message.content
        }));

      return {
        url: 'https://api.anthropic.com/v1/messages',
        headers: {
          'content-type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: {
          model: modelKey,
          system: input.parameterSnapshot.systemPrompt,
          messages: anthropicMessages,
          temperature: input.parameterSnapshot.temperature,
          top_p: input.parameterSnapshot.topP,
          max_tokens: input.parameterSnapshot.maxTokens
        }
      };
    }
    case 'deepseek': {
      const apiKey = env.DEEPSEEK_API_KEY || '';

      if (!apiKey) {
        throw new Error('API Key for deepseek is missing in environment variables.');
      }

      return {
        url: 'https://api.deepseek.com/chat/completions',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: {
          model: modelKey,
          messages,
          temperature: input.parameterSnapshot.temperature,
          top_p: input.parameterSnapshot.topP,
          max_tokens: input.parameterSnapshot.maxTokens
        }
      };
    }
    case 'volcengine': {
      const apiKey = env.VOLCENGINE_API_KEY || '';
      const endpointId = env.VOLCENGINE_EP_ID || '';

      if (!apiKey) {
        throw new Error('API Key for volcengine is missing in environment variables.');
      }

      if (!endpointId) {
        throw new Error('Endpoint ID for volcengine is missing in environment variables.');
      }

      return {
        url: 'https://ark.cn-beijing.volces.com/api/v3/chat/completions',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: {
          model: endpointId,
          messages,
          temperature: input.parameterSnapshot.temperature,
          top_p: input.parameterSnapshot.topP,
          max_tokens: input.parameterSnapshot.maxTokens
        }
      };
    }
    default:
      throw new Error(`Provider ${input.providerId} not supported by HttpSendMessageGateway`);
  }
}

function parseProviderResponse(
  providerId: string,
  data: unknown
): ProviderResponse {
  if (providerId === 'anthropic') {
    const content = Array.isArray((data as { content?: unknown[] }).content)
      ? (data as {
          content: Array<{ type?: string; text?: string }>;
        }).content
          .filter((item) => item.type === 'text' && typeof item.text === 'string')
          .map((item) => item.text)
          .join('\n')
      : '';

    return { content };
  }

  const content =
    (data as {
      choices?: Array<{
        message?: { content?: string };
      }>;
    }).choices?.[0]?.message?.content || '';

  return { content };
}

export class HttpSendMessageGateway implements SendMessageGateway {
  constructor(private db: PrismaClient) {}

  async generate(input: SendMessageGatewayInput): Promise<SendMessageGatewayResult> {
    const history = await this.db.message.findMany({
      where: {
        conversationId: input.conversationId,
        status: 'complete'
      },
      orderBy: {
        createdAt: 'asc'
      }
    });

    const messages = buildConversationMessages(input, history);
    const providerRequest = getProviderRequest(input, messages);

    const response = await fetch(providerRequest.url, {
      method: 'POST',
      headers: providerRequest.headers,
      body: JSON.stringify(providerRequest.body)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Gateway error for ${input.providerId}:`, errorText);
      const error: Error & { code?: string } = new Error(
        `GATEWAY_ERROR: ${response.statusText}`
      );
      error.code = response.status === 504 ? 'MODEL_TIMEOUT' : 'MODEL_UNAVAILABLE';
      throw error;
    }

    const data = await response.json();

    return parseProviderResponse(input.providerId, data);
  }
}

export {
  buildConversationMessages,
  getProviderRequest,
  parseProviderResponse
};
