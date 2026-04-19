// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import WorkspacePage from '@/app/(studio)/workspace/page';

const fetchMock = vi.fn();

const initialModels = [
  {
    id: 'openai:gpt-4.1',
    providerId: 'openai',
    providerName: 'OpenAI',
    modelKey: 'gpt-4.1',
    displayName: 'GPT-4.1',
    shortName: 'GPT-4.1',
    description: '适合稳定迭代与多轮对比。',
    defaultParameters: {
      systemPrompt: 'openai system prompt',
      temperature: 0.7,
      topP: 1,
      maxTokens: 2048
    }
  },
  {
    id: 'deepseek:deepseek-chat',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    modelKey: 'deepseek-chat',
    displayName: 'DeepSeek Chat (V3)',
    shortName: 'V3',
    description: '适合真实发送链路验证。',
    defaultParameters: {
      systemPrompt: 'deepseek system prompt',
      temperature: 0.7,
      topP: 1,
      maxTokens: 2048
    }
  }
];

const refreshedModels = [initialModels[1]];

const initialConversationList = [
  {
    id: 'openai-root',
    title: 'OpenAI Root',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    updatedAt: '2026-04-19T10:00:00.000Z'
  },
  {
    id: 'deepseek-branch',
    title: 'DeepSeek Branch',
    modelId: 'deepseek:deepseek-chat',
    sourceConversationId: 'openai-root',
    updatedAt: '2026-04-19T10:01:00.000Z'
  }
];

const refreshedConversationList = [initialConversationList[1]];

const conversationDetails = {
  'openai-root': {
    id: 'openai-root',
    title: 'OpenAI Root',
    userId: 'user-1',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    model: initialModels[0],
    sourceConversation: null,
    messages: [
      {
        id: 'openai-system',
        role: 'system',
        content: 'openai system prompt'
      },
      {
        id: 'openai-user',
        role: 'user',
        content: '先以 OpenAI 基线验证。'
      },
      {
        id: 'openai-assistant',
        role: 'assistant',
        content: '这是旧标签页里的不可用基线。'
      }
    ]
  },
  'deepseek-branch': {
    id: 'deepseek-branch',
    title: 'DeepSeek Branch',
    userId: 'user-1',
    modelId: 'deepseek:deepseek-chat',
    sourceConversationId: 'openai-root',
    model: initialModels[1],
    sourceConversation: {
      id: 'openai-root',
      title: 'OpenAI Root'
    },
    messages: [
      {
        id: 'deepseek-system',
        role: 'system',
        content: 'deepseek system prompt'
      },
      {
        id: 'deepseek-user',
        role: 'user',
        content: '回到前台后应该只剩可用分支。'
      },
      {
        id: 'deepseek-assistant',
        role: 'assistant',
        content: '这是刷新后的可用分支。'
      }
    ]
  }
} as const;

function jsonResponse(body: unknown, status = 200) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status,
      headers: {
        'content-type': 'application/json'
      }
    })
  );
}

describe('WorkspacePage refresh behavior', () => {
  beforeEach(() => {
    let phase: 'initial' | 'refreshed' = 'initial';

    fetchMock.mockReset();
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/models' && method === 'GET') {
        return jsonResponse(phase === 'initial' ? initialModels : refreshedModels);
      }

      if (url === '/api/conversations' && method === 'GET') {
        return jsonResponse(
          phase === 'initial' ? initialConversationList : refreshedConversationList
        );
      }

      if (url.startsWith('/api/conversations/') && method === 'GET') {
        const conversationId = url.split('/').at(-1) as keyof typeof conversationDetails;
        return jsonResponse(conversationDetails[conversationId]);
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });

    vi.stubGlobal('fetch', fetchMock);

    Object.defineProperty(window, '__setRefreshPhase', {
      configurable: true,
      value: (nextPhase: 'initial' | 'refreshed') => {
        phase = nextPhase;
      }
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(window, '__setRefreshPhase');
    vi.unstubAllGlobals();
  });

  it('refreshes on window focus and removes stale unavailable branches', async () => {
    render(<WorkspacePage />);

    const branchList = await screen.findByRole('list');
    expect(within(branchList).getByRole('button', { name: '查看分支 OpenAI Root' })).toBeInTheDocument();
    expect(screen.getByText(/当前模型：\s*OpenAI\s*GPT-4\.1/)).toBeInTheDocument();

    (
      window as Window & {
        __setRefreshPhase: (nextPhase: 'initial' | 'refreshed') => void;
      }
    ).__setRefreshPhase('refreshed');

    fireEvent(window, new Event('focus'));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/models', undefined);
      expect(screen.queryByRole('button', { name: '查看分支 OpenAI Root' })).not.toBeInTheDocument();
    });

    expect(screen.getByRole('button', { name: '查看分支 DeepSeek Branch' })).toBeInTheDocument();
    expect(screen.getByText(/当前模型：\s*DeepSeek\s*DeepSeek Chat \(V3\)/)).toBeInTheDocument();
  });
});
