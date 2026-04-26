import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindConversation = vi.fn();
const mockSendMessage = vi.fn();
const mockFindModelById = vi.fn();
const mockIsModelConfigured = vi.fn();
const mockGetSessionUserFromRequest = vi.fn();

vi.mock('@/lib/auth/current-user', () => ({
  getSessionUserFromRequest: (...args: unknown[]) => mockGetSessionUserFromRequest(...args)
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    conversation: {
      findUnique: (...args: unknown[]) => mockFindConversation(...args)
    }
  }
}));

vi.mock('@/domain/message/send-message-service', () => ({
  sendMessage: (...args: unknown[]) => mockSendMessage(...args)
}));

vi.mock('@/modules/model/catalog', () => ({
  findModelById: (...args: unknown[]) => mockFindModelById(...args),
  isModelConfigured: (...args: unknown[]) => mockIsModelConfigured(...args)
}));

import { POST as messageRoute } from '@/app/api/conversations/[id]/messages/route';

beforeEach(() => {
  mockFindConversation.mockReset();
  mockSendMessage.mockReset();
  mockFindModelById.mockReset();
  mockIsModelConfigured.mockReset();
  mockGetSessionUserFromRequest.mockReset();

  mockFindConversation.mockResolvedValue({
    id: 'conversation-1',
    userId: 'user-1',
    modelId: 'openai:gpt-4.1',
    model: {
      defaultParameters: {
        systemPrompt: '',
        temperature: 0.7,
        topP: 1,
        maxTokens: 1024
      }
    }
  });
  mockFindModelById.mockReturnValue({
    id: 'openai:gpt-4.1',
    providerId: 'openai'
  });
  mockIsModelConfigured.mockReturnValue(true);
  mockGetSessionUserFromRequest.mockResolvedValue({
    id: 'user-1',
    email: 'user-1@example.com'
  });
});

describe('message route error handling', () => {
  it('returns MODEL_TIMEOUT for timeout errors from gateway flow', async () => {
    const timeoutError = Object.assign(new Error('gateway timeout'), {
      code: 'TIMEOUT'
    });
    mockSendMessage.mockRejectedValue(timeoutError);

    const response = await messageRoute(
      new Request('http://localhost/api/conversations/conversation-1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          content: 'hello'
        })
      }),
      {
        params: Promise.resolve({
          id: 'conversation-1'
        })
      }
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: 'MODEL_TIMEOUT'
    });
  });

  it('returns MODEL_UNAVAILABLE for non-timeout errors', async () => {
    mockSendMessage.mockRejectedValue(new Error('provider unavailable'));

    const response = await messageRoute(
      new Request('http://localhost/api/conversations/conversation-1/messages', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          content: 'hello'
        })
      }),
      {
        params: Promise.resolve({
          id: 'conversation-1'
        })
      }
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toEqual({
      error: 'MODEL_UNAVAILABLE'
    });
  });
});
