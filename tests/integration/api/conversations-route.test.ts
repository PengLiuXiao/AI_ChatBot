import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindMany = vi.fn();
const mockGetSessionUserFromRequest = vi.fn();

vi.mock('@/lib/auth/current-user', () => ({
  getSessionUserFromRequest: (...args: unknown[]) => mockGetSessionUserFromRequest(...args)
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    conversation: {
      findMany: (...args: unknown[]) => mockFindMany(...args)
    }
  }
}));

import { GET } from '@/app/api/conversations/route';

describe('/api/conversations', () => {
  beforeEach(() => {
    mockFindMany.mockReset();
    mockGetSessionUserFromRequest.mockReset();
    mockGetSessionUserFromRequest.mockResolvedValue({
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
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:00:00.000Z'
      },
      {
        id: 'deepseek-conversation',
        title: 'DeepSeek 会话',
        modelId: 'deepseek:deepseek-chat',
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
      orderBy: {
        updatedAt: 'desc'
      }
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
        sourceConversationId: null,
        updatedAt: '2026-04-19T00:01:00.000Z'
      },
      {
        id: 'openai-conversation',
        title: 'OpenAI 会话',
        modelId: 'openai:gpt-4.1',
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
});
