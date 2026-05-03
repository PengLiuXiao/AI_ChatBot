import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindMany = vi.fn();
const mockConversationCreate = vi.fn();
const mockUserFindUnique = vi.fn();
const mockModelInfoFindUnique = vi.fn();
const mockModelInfoUpsert = vi.fn();
const mockGetSessionUserFromRequest = vi.fn();

vi.mock('@/lib/auth/current-user', () => ({
  getSessionUserFromRequest: (...args: unknown[]) => mockGetSessionUserFromRequest(...args)
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockUserFindUnique(...args)
    },
    modelInfo: {
      findUnique: (...args: unknown[]) => mockModelInfoFindUnique(...args),
      upsert: (...args: unknown[]) => mockModelInfoUpsert(...args)
    },
    conversation: {
      findMany: (...args: unknown[]) => mockFindMany(...args),
      create: (...args: unknown[]) => mockConversationCreate(...args)
    }
  }
}));

import { GET, POST } from '@/app/api/conversations/route';

describe('/api/conversations', () => {
  beforeEach(() => {
    mockFindMany.mockReset();
    mockConversationCreate.mockReset();
    mockUserFindUnique.mockReset();
    mockModelInfoFindUnique.mockReset();
    mockModelInfoUpsert.mockReset();
    mockGetSessionUserFromRequest.mockReset();
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: 'user-1',
      email: 'user-1@example.com'
    });
    mockUserFindUnique.mockResolvedValue({
      id: 'user-1',
      email: 'user-1@example.com'
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns 401 when the request has no active session', async () => {
    mockGetSessionUserFromRequest.mockResolvedValue(null);

    const response = await GET(new Request('http://localhost/api/conversations'));

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: 'UNAUTHORIZED'
    });
    expect(mockFindMany).not.toHaveBeenCalled();
  });

  it('returns only conversations whose model is available in the current env', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'deepseek-key');

    mockFindMany.mockResolvedValue([
      {
        id: 'openai-conversation',
        title: 'OpenAI 会话',
        modelId: 'openai:gpt-4.1',
        isPinned: false,
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:00:00.000Z'
      },
      {
        id: 'deepseek-conversation',
        title: 'DeepSeek 会话',
        modelId: 'deepseek:deepseek-chat',
        isPinned: true,
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:01:00.000Z'
      }
    ]);

    const response = await GET(new Request('http://localhost/api/conversations'));

    expect(response.status).toBe(200);
    expect(mockFindMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1'
      },
      orderBy: [
        {
          isPinned: 'desc'
        },
        {
          updatedAt: 'desc'
        }
      ]
    });
    await expect(response.json()).resolves.toEqual([
      expect.objectContaining({
        id: 'deepseek-conversation',
        modelId: 'deepseek:deepseek-chat'
      })
    ]);
  });

  it('keeps deepseek conversations and omits openai conversations when both exist', async () => {
    vi.stubEnv('DEEPSEEK_API_KEY', 'deepseek-key');

    mockFindMany.mockResolvedValue([
      {
        id: 'deepseek-conversation',
        title: 'DeepSeek 会话',
        modelId: 'deepseek:deepseek-reasoner',
        isPinned: true,
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:01:00.000Z'
      },
      {
        id: 'openai-conversation',
        title: 'OpenAI 会话',
        modelId: 'openai:gpt-4.1',
        isPinned: false,
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:00:00.000Z'
      }
    ]);

    const response = await GET(new Request('http://localhost/api/conversations'));
    const body = await response.json();

    expect(body).toEqual([
      expect.objectContaining({
        id: 'deepseek-conversation',
        modelId: 'deepseek:deepseek-reasoner'
      })
    ]);
  });

  it('returns 500 when the database lookup throws', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFindMany.mockRejectedValue(new Error('database unavailable'));

    const response = await GET(new Request('http://localhost/api/conversations'));

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: 'INTERNAL_SERVER_ERROR'
    });
    expect(errorSpy).toHaveBeenCalled();
  });

  it('creates a first conversation for the signed-in user', async () => {
    vi.stubEnv('OPENAI_API_KEY', 'openai-key');

    mockModelInfoFindUnique.mockResolvedValue({
      id: 'openai:gpt-4.1',
      providerId: 'openai',
      providerName: 'OpenAI',
      modelKey: 'gpt-4.1',
      displayName: 'GPT-4.1',
      shortName: 'GPT-4.1',
      description: 'test model',
      defaultParameters: {
        systemPrompt: 'You are a helpful assistant.',
        temperature: 0.7,
        topP: 1,
        maxTokens: 4096
      }
    });
    mockConversationCreate.mockResolvedValue({
      id: 'conversation-1',
      title: '第一条对话',
      modelId: 'openai:gpt-4.1',
      isPinned: false,
      userId: 'user-1',
      sourceConversationId: null
    });

    const response = await POST(
      new Request('http://localhost/api/conversations', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          title: '第一条对话',
          modelId: 'openai:gpt-4.1'
        })
      })
    );

    expect(response.status).toBe(201);
    expect(mockConversationCreate).toHaveBeenCalledWith({
      data: {
        title: '第一条对话',
        modelId: 'openai:gpt-4.1',
        userId: 'user-1'
      }
    });
    await expect(response.json()).resolves.toEqual(
      expect.objectContaining({
        id: 'conversation-1',
        title: '第一条对话',
        modelId: 'openai:gpt-4.1'
      })
    );
  });

  it('rejects invalid input when creating a conversation', async () => {
    const response = await POST(
      new Request('http://localhost/api/conversations', {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          title: '',
          modelId: ''
        })
      })
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_INPUT'
    });
    expect(mockConversationCreate).not.toHaveBeenCalled();
  });
});
