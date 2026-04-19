import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { HttpSendMessageGateway } from '@/modules/gateway/http-gateway';

const findMessagesMock = vi.fn();
const fetchMock = vi.fn();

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

  it('calls the OpenAI chat completions endpoint with the configured api key', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-test-key');
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: 'OpenAI response'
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
      modelId: 'openai:gpt-4.1',
      providerId: 'openai',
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
      content: 'OpenAI response'
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      Authorization: 'Bearer openai-test-key'
    });

    const payload = JSON.parse(String(init.body));
    expect(payload).toMatchObject({
      model: 'gpt-4.1',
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

  it('calls the Anthropic messages endpoint with the provider-specific payload shape', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'anthropic-test-key');
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          content: [
            {
              type: 'text',
              text: 'Anthropic response'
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
      modelId: 'anthropic:claude-sonnet',
      providerId: 'anthropic',
      content: '你好',
      parameterSnapshot: {
        systemPrompt: 'You are careful.',
        temperature: 0.5,
        topP: 0.9,
        maxTokens: 640
      },
      userMessageId: 'message-1'
    });

    expect(result).toEqual({
      content: 'Anthropic response'
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.headers).toMatchObject({
      'content-type': 'application/json',
      'x-api-key': 'anthropic-test-key',
      'anthropic-version': '2023-06-01'
    });

    const payload = JSON.parse(String(init.body));
    expect(payload).toMatchObject({
      model: 'claude-sonnet',
      system: 'You are careful.',
      temperature: 0.5,
      top_p: 0.9,
      max_tokens: 640
    });
    expect(payload.messages).toEqual([
      { role: 'user', content: '第一条用户消息' },
      { role: 'assistant', content: '第一条助手回复' }
    ]);
  });
});
