import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildChatCompletionsUrl,
  HttpSendMessageGateway
} from '@/modules/gateway/http-gateway';

const findMessagesMock = vi.fn();
const fetchMock = vi.fn();
const encoder = new TextEncoder();

function streamResponse(chunks: string[]) {
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) {
          controller.enqueue(encoder.encode(chunk));
        }
        controller.close();
      }
    }),
    {
      status: 200,
      headers: {
        'content-type': 'text/event-stream'
      }
    }
  );
}

async function collectStream(stream: AsyncIterable<string>) {
  const chunks: string[] = [];

  for await (const chunk of stream) {
    chunks.push(chunk);
  }

  return chunks;
}

describe('HttpSendMessageGateway', () => {
  beforeEach(() => {
    findMessagesMock.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);

    findMessagesMock.mockResolvedValue([
      {
        role: 'user',
        content: '第一条用户消息',
        status: 'complete',
        createdAt: new Date('2026-04-18T10:00:00Z')
      },
      {
        role: 'assistant',
        content: '第一条助手回复',
        status: 'complete',
        createdAt: new Date('2026-04-18T10:00:01Z')
      }
    ]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('calls the Agnes APIHub endpoint with the configured api key', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-test-key');
    vi.stubEnv('AGNES_BASE_URL', 'https://apihub.agnes-ai.com/v1');
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: 'Agnes response'
              }
            }
          ]
        }),
        {
          status: 200,
          headers: {
            'content-type': 'application/json'
          }
        }
      )
    );

    const gateway = new HttpSendMessageGateway({
      message: {
        findMany: findMessagesMock
      }
    } as never);

    const result = await gateway.generate({
      conversationId: 'conversation-1',
      userId: 'user-1',
      modelId: 'agnes:agnes-2.0-flash',
      providerId: 'agnes',
      content: '你好',
      parameterSnapshot: {
        systemPrompt: 'Be concise.',
        temperature: 0.2,
        topP: 0.8,
        maxTokens: 512
      },
      userMessageId: 'message-1'
    });

    expect(result).toEqual({
      content: 'Agnes response'
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://apihub.agnes-ai.com/v1/chat/completions');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer agnes-test-key'
    });

    const payload = JSON.parse(String(init.body));
    expect(payload).toMatchObject({
      model: 'agnes-2.0-flash',
      temperature: 0.2,
      top_p: 0.8,
      max_tokens: 512
    });
    expect(payload.messages).toEqual([
      { role: 'system', content: 'Be concise.' },
      { role: 'user', content: '第一条用户消息' },
      { role: 'assistant', content: '第一条助手回复' }
    ]);
  });

  it('streams Agnes chat completion deltas', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-test-key');
    vi.stubEnv('AGNES_BASE_URL', 'https://apihub.agnes-ai.com/v1');
    fetchMock.mockResolvedValue(
      streamResponse([
        'data: {"choices":[{"delta":{"content":"你"}}]}\n\n',
        'data: {"choices":[{"delta":{"content":"好"}}]}\n\n',
        'data: [DONE]\n\n'
      ])
    );

    const gateway = new HttpSendMessageGateway({
      message: {
        findMany: findMessagesMock
      }
    } as never);

    const chunks = await collectStream(
      gateway.stream({
        conversationId: 'conversation-1',
        userId: 'user-1',
        modelId: 'agnes:agnes-2.0-flash',
        providerId: 'agnes',
        content: '你好',
        parameterSnapshot: {
          systemPrompt: 'Be concise.',
          temperature: 0.2,
          topP: 0.8,
          maxTokens: 512
        },
        userMessageId: 'message-1'
      })
    );

    expect(chunks).toEqual(['你', '好']);

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(init.body))).toMatchObject({
      stream: true
    });
  });

  it('throws when AGNES_API_KEY is missing', async () => {
    vi.stubEnv('AGNES_API_KEY', '');

    const gateway = new HttpSendMessageGateway({
      message: {
        findMany: findMessagesMock
      }
    } as never);

    await expect(
      gateway.generate({
        conversationId: 'conversation-1',
        userId: 'user-1',
        modelId: 'agnes:agnes-2.0-flash',
        providerId: 'agnes',
        content: '你好',
        parameterSnapshot: {
          systemPrompt: '',
          temperature: 0.7,
          topP: 1,
          maxTokens: 4096
        },
        userMessageId: 'message-1'
      })
    ).rejects.toThrow('API Key for agnes is missing');
  });

  it('normalizes base URLs and full endpoint URLs correctly without duplicate path', () => {
    expect(buildChatCompletionsUrl('https://apihub.agnes-ai.com/v1')).toBe(
      'https://apihub.agnes-ai.com/v1/chat/completions'
    );
    expect(buildChatCompletionsUrl('https://apihub.agnes-ai.com/v1/chat/completions')).toBe(
      'https://apihub.agnes-ai.com/v1/chat/completions'
    );
    expect(buildChatCompletionsUrl('https://api.deepseek.com/chat/completions')).toBe(
      'https://api.deepseek.com/chat/completions'
    );
    expect(buildChatCompletionsUrl('https://api.deepseek.com/v1/')).toBe(
      'https://api.deepseek.com/v1/chat/completions'
    );
  });
});
