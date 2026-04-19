// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import WorkspacePage from '@/app/(studio)/workspace/page';

const fetchMock = vi.fn();

const models = [
  {
    id: 'openai:gpt-4.1',
    providerId: 'openai',
    providerName: 'OpenAI',
    modelKey: 'gpt-4.1',
    displayName: 'GPT-4.1',
    shortName: 'GPT-4.1',
    description: '适合稳定迭代与多轮对比。',
    defaultParameters: {
      systemPrompt: 'default system prompt',
      temperature: 0.7,
      topP: 1,
      maxTokens: 2048
    }
  },
  {
    id: 'anthropic:claude-sonnet',
    providerId: 'anthropic',
    providerName: 'Anthropic',
    modelKey: 'claude-sonnet',
    displayName: 'Claude Sonnet',
    shortName: 'Claude Sonnet',
    description: '适合需要语气打磨与长文重写的分支。',
    defaultParameters: {
      systemPrompt: 'anthropic system prompt',
      temperature: 0.5,
      topP: 0.9,
      maxTokens: 2048
    }
  }
];

const conversationList = [
  {
    id: 'search-experiment',
    title: 'Search Experiment',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    updatedAt: '2026-04-18T10:00:00.000Z'
  },
  {
    id: 'tone-pass',
    title: 'Tone Pass',
    modelId: 'openai:gpt-4.1',
    sourceConversationId: null,
    updatedAt: '2026-04-18T09:00:00.000Z'
  }
];

function buildConversationDetail(
  id: string,
  title: string,
  modelId: string,
  systemPrompt: string,
  messages: Array<{ id: string; role: 'system' | 'user' | 'assistant'; content: string }>
) {
  const model = models.find((item) => item.id === modelId);

  return {
    id,
    title,
    userId: 'user-1',
    modelId,
    sourceConversationId: null,
    model: {
      ...model,
      defaultParameters: {
        systemPrompt,
        temperature: 0.7,
        topP: 1,
        maxTokens: 2048
      }
    },
    sourceConversation: null,
    messages
  };
}

const conversationDetails = {
  'search-experiment': buildConversationDetail(
    'search-experiment',
    'Search Experiment',
    'openai:gpt-4.1',
    'You are a helpful assistant that thinks in branches.',
    [
      {
        id: 'search-system',
        role: 'system',
        content: 'You are a helpful assistant that thinks in branches.'
      },
      {
        id: 'search-user',
        role: 'user',
        content: 'Show me where prompt tuning lives in the workspace.'
      },
      {
        id: 'search-assistant',
        role: 'assistant',
        content: 'Use the right inspector.'
      }
    ]
  ),
  'tone-pass': buildConversationDetail(
    'tone-pass',
    'Tone Pass',
    'openai:gpt-4.1',
    'Keep responses concise, calm, and helpful for support-style conversations.',
    [
      {
        id: 'tone-system',
        role: 'system',
        content: 'Keep responses concise, calm, and helpful for support-style conversations.'
      },
      {
        id: 'tone-user',
        role: 'user',
        content: '把文案语气再收紧一点，但不要显得冷。'
      },
      {
        id: 'tone-assistant',
        role: 'assistant',
        content: '可以减少修饰词、缩短句子。'
      }
    ]
  )
};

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

function setupFetchMock() {
  fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url === '/api/models' && method === 'GET') {
      return jsonResponse(models);
    }

    if (url === '/api/conversations' && method === 'GET') {
      return jsonResponse(conversationList);
    }

    if (url.startsWith('/api/conversations/') && method === 'GET') {
      const conversationId = url.split('/').at(-1) as keyof typeof conversationDetails;
      return jsonResponse(conversationDetails[conversationId]);
    }

    if (url === '/api/conversations/search-experiment/branch' && method === 'POST') {
      return jsonResponse({
        conversation: {
          id: 'search-experiment-claude',
          title: 'Search Experiment · Claude Sonnet',
          userId: 'user-1',
          modelId: 'anthropic:claude-sonnet',
          sourceConversationId: 'search-experiment'
        },
        messages: conversationDetails['search-experiment'].messages
      }, 201);
    }

    if (url === '/api/conversations/search-experiment/messages' && method === 'POST') {
      return jsonResponse(
        {
          userMessage: {
            id: 'new-user-message',
            role: 'user',
            content: '请帮我总结一下。',
            modelId: 'openai:gpt-4.1',
            status: 'complete'
          },
          assistantMessage: {
            id: 'new-assistant-message',
            role: 'assistant',
            content: '这是新的真实回复。',
            modelId: 'openai:gpt-4.1',
            status: 'complete'
          }
        },
        201
      );
    }

    return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
  });
}

describe('WorkspacePage', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
    setupFetchMock();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('loads the workspace from real api data and renders the selected model', async () => {
    render(<WorkspacePage />);

    await waitFor(() =>
      expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment')
    );

    expect(screen.getByText('当前模型：OpenAI GPT-4.1')).toBeVisible();
    expect(
      screen.getByRole('button', { name: '切换到 OpenAI GPT-4.1' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(
      screen.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' })
    ).toBeVisible();
  });

  it('keeps prompt tuning isolated per fetched branch', async () => {
    render(<WorkspacePage />);

    await waitFor(() =>
      expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment')
    );

    fireEvent.click(screen.getByRole('button', { name: '打开提示调优' }));
    fireEvent.change(screen.getByLabelText('系统提示词'), {
      target: { value: '为搜索实验分支保持检索优先。' }
    });
    fireEvent.change(screen.getByLabelText('温度'), {
      target: { value: '1.1' }
    });

    fireEvent.click(screen.getByRole('button', { name: '查看分支 Tone Pass' }));

    expect(screen.getByLabelText('当前分支')).toHaveTextContent('Tone Pass');
    expect(screen.getByLabelText('系统提示词')).toHaveValue(
      'Keep responses concise, calm, and helpful for support-style conversations.'
    );
    expect(screen.getByLabelText('温度')).toHaveValue(0.7);

    fireEvent.click(screen.getByRole('button', { name: '查看分支 Search Experiment' }));

    expect(screen.getByLabelText('系统提示词')).toHaveValue('为搜索实验分支保持检索优先。');
    expect(screen.getByLabelText('温度')).toHaveValue(1.1);
  });

  it('creates and reuses a derived branch through the branch api when switching models', async () => {
    render(<WorkspacePage />);

    await waitFor(() =>
      expect(screen.getAllByRole('button', { name: /查看分支 / })).toHaveLength(2)
    );

    fireEvent.click(screen.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' }));

    await waitFor(() =>
      expect(screen.getByLabelText('当前分支')).toHaveTextContent(
        'Search Experiment · Claude Sonnet'
      )
    );
    expect(screen.getAllByRole('button', { name: /查看分支 / })).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: '查看分支 Search Experiment' }));
    fireEvent.click(screen.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' }));

    await waitFor(() =>
      expect(screen.getByLabelText('当前分支')).toHaveTextContent(
        'Search Experiment · Claude Sonnet'
      )
    );

    const branchCalls = fetchMock.mock.calls.filter(
      ([url, init]) =>
        String(url) === '/api/conversations/search-experiment/branch' &&
        (init as RequestInit | undefined)?.method === 'POST'
    );

    expect(branchCalls).toHaveLength(1);
  });

  it('sends a message through the conversation api and appends the assistant reply', async () => {
    render(<WorkspacePage />);

    await waitFor(() =>
      expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment')
    );

    fireEvent.change(screen.getByLabelText('消息输入框'), {
      target: { value: '请帮我总结一下。' }
    });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '发送消息' })).toBeEnabled()
    );
    fireEvent.click(screen.getByRole('button', { name: '发送消息' }));

    await waitFor(() =>
      expect(
        within(screen.getByLabelText('会话记录')).getByText('这是新的真实回复。')
      ).toBeVisible()
    );

    const sendCall = fetchMock.mock.calls.find(
      ([url, init]) =>
        String(url) === '/api/conversations/search-experiment/messages' &&
        (init as RequestInit | undefined)?.method === 'POST'
    );

    expect(sendCall).toBeTruthy();
    expect(JSON.parse(String((sendCall?.[1] as RequestInit).body))).toMatchObject({
      content: '请帮我总结一下。',
      parameters: {
        systemPrompt: 'You are a helpful assistant that thinks in branches.'
      }
    });
  });

  it('shows a configuration-specific error when sending a message to an unavailable model', async () => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/models' && method === 'GET') {
        return jsonResponse(models);
      }

      if (url === '/api/conversations' && method === 'GET') {
        return jsonResponse(conversationList);
      }

      if (url.startsWith('/api/conversations/') && method === 'GET') {
        const conversationId = url.split('/').at(-1) as keyof typeof conversationDetails;
        return jsonResponse(conversationDetails[conversationId]);
      }

      if (url === '/api/conversations/search-experiment/messages' && method === 'POST') {
        return jsonResponse(
          {
            error: 'MODEL_NOT_CONFIGURED'
          },
          409
        );
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });

    render(<WorkspacePage />);

    await waitFor(() =>
      expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment')
    );

    fireEvent.change(screen.getByLabelText('消息输入框'), {
      target: { value: '请帮我总结一下。' }
    });
    fireEvent.click(screen.getByRole('button', { name: '发送消息' }));

    await waitFor(() =>
      expect(
        screen.getByText('当前模型未配置，请切换到已配置模型或补充环境变量。')
      ).toBeVisible()
    );
  });

  it('shows a configuration-specific error when branching to an unavailable model', async () => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/models' && method === 'GET') {
        return jsonResponse(models);
      }

      if (url === '/api/conversations' && method === 'GET') {
        return jsonResponse(conversationList);
      }

      if (url.startsWith('/api/conversations/') && method === 'GET') {
        const conversationId = url.split('/').at(-1) as keyof typeof conversationDetails;
        return jsonResponse(conversationDetails[conversationId]);
      }

      if (url === '/api/conversations/search-experiment/branch' && method === 'POST') {
        return jsonResponse(
          {
            error: 'MODEL_NOT_CONFIGURED'
          },
          409
        );
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });

    render(<WorkspacePage />);

    await waitFor(() =>
      expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment')
    );

    fireEvent.click(screen.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' }));

    await waitFor(() =>
      expect(
        screen.getByText('目标模型当前不可用，请切换到已配置模型或补充环境变量。')
      ).toBeVisible()
    );
  });

  it('only renders branches whose model is available in the current environment', async () => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/models' && method === 'GET') {
        return jsonResponse([models[1]]);
      }

      if (url === '/api/conversations' && method === 'GET') {
        return jsonResponse(conversationList);
      }

      if (url.startsWith('/api/conversations/') && method === 'GET') {
        const conversationId = url.split('/').at(-1) as keyof typeof conversationDetails;
        return jsonResponse(conversationDetails[conversationId]);
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });

    render(<WorkspacePage />);

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: '暂无真实会话' })).toBeVisible()
    );

    expect(
      screen.getByText('当前数据库里没有绑定可用模型的会话，先创建一条可用会话后再进入分支工作区。')
    ).toBeVisible();
    expect(screen.queryByLabelText('工作区布局')).not.toBeInTheDocument();
  });
});
