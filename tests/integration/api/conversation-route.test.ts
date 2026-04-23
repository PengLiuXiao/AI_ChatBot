import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindUnique = vi.fn();

vi.mock('@/lib/db', () => ({
  prisma: {
    conversation: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args)
    }
  }
}));

import { GET } from '@/app/api/conversations/[id]/route';

describe('/api/conversations/[id]', () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 200 when the conversation exists', async () => {
    mockFindUnique.mockResolvedValue({
      id: 'conversation-1',
      userId: 'user-1',
      title: '真实工作区会话',
      modelId: 'deepseek:deepseek-chat',
      sourceConversationId: null,
      model: {
        id: 'deepseek:deepseek-chat'
      },
      sourceConversation: null,
      messages: []
    });

    const response = await GET(new Request('http://localhost/api/conversations/conversation-1'), {
      params: Promise.resolve({
        id: 'conversation-1'
      })
    });

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual(
      expect.objectContaining({
        id: 'conversation-1'
      })
    );
  });

  it('returns 500 when the database lookup throws', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mockFindUnique.mockRejectedValue(new Error('database unavailable'));

    const response = await GET(new Request('http://localhost/api/conversations/conversation-1'), {
      params: Promise.resolve({
        id: 'conversation-1'
      })
    });

    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: 'INTERNAL_SERVER_ERROR'
    });
    expect(errorSpy).toHaveBeenCalled();
  });
});
