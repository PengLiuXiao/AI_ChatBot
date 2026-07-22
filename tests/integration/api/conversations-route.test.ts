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
    vi.stubEnv('AGNES_API_KEY', 'agnes-key');

    mockFindMany.mockResolvedValue([
      {
        id: 'unknown-conversation',
        title: 'Unknown 会话',
        modelId: 'unknown:some-model',
        isPinned: false,
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:00:00.000Z'
      },
      {
        id: 'agnes-conversation',
        title: 'Agnes 会话',
        modelId: 'agnes:agnes-2.0-flash',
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
        id: 'agnes-conversation',
        modelId: 'agnes:agnes-2.0-flash'
      })
    ]);
  });

  it('keeps agnes conversations and omits unconfigured conversations', async () => {
    vi.stubEnv('AGNES_API_KEY', 'agnes-key');

    mockFindMany.mockResolvedValue([
      {
        id: 'agnes-conversation',
        title: 'Agnes 会话',
        modelId: 'agnes:agnes-2.0-flash',
        isPinned: true,
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:01:00.000Z'
      },
      {
        id: 'unknown-conversation',
        title: 'Unknown 会话',
        modelId: 'other:some-model',
        isPinned: false,
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:00:00.000Z'
      }
    ]);

    const response = await GET(new Request('http://localhost/api/conversations'));
    const body = await response.json();

    expect(body).toEqual([
      expect.objectContaining({
        id: 'agnes-conversation',
        modelId: 'agnes:agnes-2.0-flash'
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
    vi.stubEnv('AGNES_API_KEY', 'agnes-key');

    mockModelInfoFindUnique.mockResolvedValue({
      id: 'agnes:agnes-2.0-flash',
      providerId: 'agnes',
      providerName: 'Agnes',
      modelKey: 'agnes-2.0-flash',
      displayName: 'Agnes 2.0 Flash',
      shortName: 'Agnes Flash',
      description: 'Agnes AI fast model for general chat and lightweight reasoning.',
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
      modelId: 'agnes:agnes-2.0-flash',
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
          modelId: 'agnes:agnes-2.0-flash'
        })
      })
    );

    expect(response.status).toBe(201);
    expect(mockConversationCreate).toHaveBeenCalledWith({
      data: {
        title: '第一条对话',
        modelId: 'agnes:agnes-2.0-flash',
        userId: 'user-1'
      }
    });
    await expect(response.json()).resolves.toEqual(
      expect.objectContaining({
        id: 'conversation-1',
        title: '第一条对话',
        modelId: 'agnes:agnes-2.0-flash'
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
