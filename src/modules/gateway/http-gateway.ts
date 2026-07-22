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

function buildOpenAICompatibleRequest(
  url: string,
  apiKey: string,
  modelKey: string,
  messages: ChatMessage[],
  input: SendMessageGatewayInput,
  options: { stream?: boolean }
): ProviderRequest {
  return {
    url,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: {
      model: modelKey,
      messages,
      temperature: input.parameterSnapshot.temperature,
      top_p: input.parameterSnapshot.topP,
      max_tokens: input.parameterSnapshot.maxTokens,
      ...(options.stream ? { stream: true } : {})
    }
  };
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

// Add new provider cases here when onboarding additional model suppliers.
// All OpenAI-compatible providers can reuse buildOpenAICompatibleRequest.
function getProviderRequest(
  input: SendMessageGatewayInput,
  messages: ChatMessage[],
  env: NodeJS.ProcessEnv = process.env,
  options: { stream?: boolean } = {}
): ProviderRequest {
  const modelKey = extractModelKey(input.modelId);

  switch (input.providerId) {
    case 'agnes': {
      const apiKey = env.AGNES_API_KEY || '';
      const baseUrl = env.AGNES_BASE_URL || 'https://apihub.agnes-ai.com/v1';

      if (!apiKey) {
        throw new Error('API Key for agnes is missing in environment variables.');
      }

      return buildOpenAICompatibleRequest(
        `${baseUrl.replace(/\/+$/, '')}/chat/completions`,
        apiKey,
        modelKey,
        messages,
        input,
        options
      );
    }
    default:
      throw new Error(`Provider ${input.providerId} not supported by HttpSendMessageGateway`);
  }
}

function parseProviderResponse(
  _providerId: string,
  data: unknown
): ProviderResponse {
  const content =
    (data as {
      choices?: Array<{
        message?: { content?: string };
      }>;
    }).choices?.[0]?.message?.content || '';

  return { content };
}

function parseSseFrame(frame: string) {
  let event = 'message';
  const dataLines: string[] = [];

  for (const rawLine of frame.split(/\r?\n/)) {
    const line = rawLine.trimEnd();

    if (line.startsWith('event:')) {
      event = line.slice('event:'.length).trim();
      continue;
    }

    if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trimStart());
    }
  }

  return {
    event,
    data: dataLines.join('\n')
  };
}

function parseOpenAICompatibleDelta(data: string) {
  if (!data || data === '[DONE]') {
    return null;
  }

  const parsed = JSON.parse(data) as {
    choices?: Array<{
      delta?: {
        content?: string;
      };
    }>;
  };

  return parsed.choices?.[0]?.delta?.content ?? null;
}

// All current providers use OpenAI-compatible SSE format.
// Add provider-specific parsers here when onboarding non-compatible providers.
function parseProviderStreamDelta(_providerId: string, frame: string) {
  const { data } = parseSseFrame(frame);

  return parseOpenAICompatibleDelta(data);
}

async function* readProviderStream(
  providerId: string,
  body: ReadableStream<Uint8Array>
) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split(/\n\n/);
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      const trimmedFrame = frame.trim();

      if (!trimmedFrame) {
        continue;
      }

      const delta = parseProviderStreamDelta(providerId, trimmedFrame);

      if (delta) {
        yield delta;
      }
    }
  }

  buffer += decoder.decode();

  if (buffer.trim()) {
    const delta = parseProviderStreamDelta(providerId, buffer.trim());

    if (delta) {
      yield delta;
    }
  }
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

  async *stream(input: SendMessageGatewayInput): AsyncIterable<string> {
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
    const providerRequest = getProviderRequest(input, messages, process.env, {
      stream: true
    });

    const response = await fetch(providerRequest.url, {
      method: 'POST',
      headers: providerRequest.headers,
      body: JSON.stringify(providerRequest.body)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Gateway stream error for ${input.providerId}:`, errorText);
      const error: Error & { code?: string } = new Error(
        `GATEWAY_ERROR: ${response.statusText}`
      );
      error.code = response.status === 504 ? 'MODEL_TIMEOUT' : 'MODEL_UNAVAILABLE';
      throw error;
    }

    if (!response.body) {
      const error: Error & { code?: string } = new Error('GATEWAY_ERROR: Missing stream body');
      error.code = 'MODEL_UNAVAILABLE';
      throw error;
    }

    for await (const delta of readProviderStream(input.providerId, response.body)) {
      yield delta;
    }
  }
}

export {
  buildConversationMessages,
  getProviderRequest,
  parseProviderStreamDelta,
  parseProviderResponse
};
