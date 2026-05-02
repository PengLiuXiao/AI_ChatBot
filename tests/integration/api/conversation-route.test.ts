import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockFindUnique = vi.fn();
const mockFindMany = vi.fn();
const mockUpdate = vi.fn();
const mockDeleteMany = vi.fn();
const mockGetSessionUserFromRequest = vi.fn();

vi.mock('@/lib/auth/current-user', () => ({
  getSessionUserFromRequest: (...args: unknown[]) => mockGetSessionUserFromRequest(...args)
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    conversation: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      findMany: (...args: unknown[]) => mockFindMany(...args),
      update: (...args: unknown[]) => mockUpdate(...args),
      deleteMany: (...args: unknown[]) => mockDeleteMany(...args)
    }
  }
}));

import { DELETE, GET, PATCH } from '@/app/api/conversations/[id]/route';

describe('/api/conversations/[id]', () => {
  beforeEach(() => {
    mockFindUnique.mockReset();
    mockFindMany.mockReset();
    mockUpdate.mockReset();
    mockDeleteMany.mockReset();
    mockGetSessionUserFromRequest.mockReset();
    mockGetSessionUserFromRequest.mockResolvedValue({
      id: 'user-1',
      email: 'user-1@example.com'
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns 401 when the request has no active session', async () => {
    mockGetSessionUserFromRequest.mockResolvedValue(null);

    const response = await GET(new Request('http://localhost/api/conversations/conversation-1'), {
      params: Promise.resolve({
        id: 'conversation-1'
      })
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toEqual({
      error: 'UNAUTHORIZED'
    });
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it('returns 200 when the conversation exists', async () => {
    mockFindUnique.mockResolvedValue({
      id: 'conversation-1',
      userId: 'user-1',
      title: '真实工作区会话',
      modelId: 'deepseek:deepseek-chat',
      isPinned: false,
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

  it('returns 404 when the conversation belongs to another user', async () => {
    mockFindUnique.mockResolvedValue({
      id: 'conversation-1',
      userId: 'user-2',
      title: '他人的会话',
      modelId: 'deepseek:deepseek-chat',
      isPinned: false,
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

    expect(response.status).toBe(404);
    await expect(response.json()).resolves.toEqual({
      error: 'NOT_FOUND'
    });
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

  it('updates the conversation title and pinned state', async () => {
    mockFindUnique.mockResolvedValue({
      id: 'conversation-1',
      userId: 'user-1',
      title: '旧标题',
      modelId: 'deepseek:deepseek-chat',
      isPinned: false
    });
    mockUpdate.mockResolvedValue({
      id: 'conversation-1',
      userId: 'user-1',
      title: '新标题',
      modelId: 'deepseek:deepseek-chat',
      isPinned: true
    });

    const response = await PATCH(
      new Request('http://localhost/api/conversations/conversation-1', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          title: '新标题',
          isPinned: true
        })
      }),
      {
        params: Promise.resolve({
          id: 'conversation-1'
        })
      }
    );

    expect(response.status).toBe(200);
    expect(mockUpdate).toHaveBeenCalledWith({
      where: {
        id: 'conversation-1'
      },
      data: {
        title: '新标题',
        isPinned: true
      }
    });
    await expect(response.json()).resolves.toEqual(
      expect.objectContaining({
        id: 'conversation-1',
        title: '新标题',
        isPinned: true
      })
    );
  });

  it('rejects invalid patch input', async () => {
    const response = await PATCH(
      new Request('http://localhost/api/conversations/conversation-1', {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({})
      }),
      {
        params: Promise.resolve({
          id: 'conversation-1'
        })
      }
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({
      error: 'INVALID_INPUT'
    });
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('deletes the target conversation and its descendants', async () => {
    mockFindUnique.mockResolvedValue({
      id: 'conversation-1',
      userId: 'user-1',
      title: '根会话',
      modelId: 'deepseek:deepseek-chat',
      isPinned: false
    });
    mockFindMany
      .mockResolvedValueOnce([{ id: 'child-1' }, { id: 'child-2' }])
      .mockResolvedValueOnce([{ id: 'grandchild-1' }])
      .mockResolvedValueOnce([]);
    mockDeleteMany.mockResolvedValue({
      count: 4
    });

    const response = await DELETE(
      new Request('http://localhost/api/conversations/conversation-1', {
        method: 'DELETE'
      }),
      {
        params: Promise.resolve({
          id: 'conversation-1'
        })
      }
    );

    expect(response.status).toBe(200);
    expect(mockDeleteMany).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        id: {
          in: ['conversation-1', 'child-1', 'child-2', 'grandchild-1']
        }
      }
    });
    await expect(response.json()).resolves.toEqual({
      deletedIds: ['conversation-1', 'child-1', 'child-2', 'grandchild-1'],
      deletedCount: 4
    });
  });
});
