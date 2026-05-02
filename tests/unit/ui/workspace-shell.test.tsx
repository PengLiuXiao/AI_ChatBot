// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.fn();
const replaceMock = vi.fn();
const refreshMock = vi.fn();
const routerMock = {
  push: pushMock,
  replace: replaceMock,
  refresh: refreshMock
};

vi.mock('next/navigation', () => ({
  useRouter: () => routerMock
}));

import { WorkspaceShell } from '@/components/workspace/workspace-shell';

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
      systemPrompt: 'openai system prompt',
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
    shortName: 'Claude',
    description: '适合长文和风格打磨。',
    defaultParameters: {
      systemPrompt: 'anthropic system prompt',
      temperature: 0.5,
      topP: 0.9,
      maxTokens: 2048
    }
  }
];

const conversations = [
  {
    id: 'root-conversation',
    title: '架构探索',
    modelId: 'openai:gpt-4.1',
    isPinned: false,
    sourceConversationId: null,
    updatedAt: '2026-04-23T12:00:00.000Z'
  },
  {
    id: 'branch-conversation',
    title: '架构探索 · Claude',
    modelId: 'anthropic:claude-sonnet',
    isPinned: false,
    sourceConversationId: 'root-conversation',
    updatedAt: '2026-04-23T12:01:00.000Z'
  }
];

const conversationDetails = {
  'root-conversation': {
    id: 'root-conversation',
    title: '架构探索',
    userId: 'user-1',
    modelId: 'openai:gpt-4.1',
    isPinned: false,
    sourceConversationId: null,
    model: models[0],
    sourceConversation: null,
    messages: [
      {
        id: 'root-user',
        role: 'user',
        content: '先看一下当前工作区结构。'
      },
      {
        id: 'root-assistant',
        role: 'assistant',
        content: '这是根会话。'
      }
    ]
  },
  'branch-conversation': {
    id: 'branch-conversation',
    title: '架构探索 · Claude',
    userId: 'user-1',
    modelId: 'anthropic:claude-sonnet',
    isPinned: false,
    sourceConversationId: 'root-conversation',
    model: models[1],
    sourceConversation: {
      id: 'root-conversation',
      title: '架构探索'
    },
    messages: [
      {
        id: 'branch-user',
        role: 'user',
        content: '继续对比 Claude 的回答。'
      },
      {
        id: 'branch-assistant',
        role: 'assistant',
        content: '这是分支会话。'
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

describe('WorkspaceShell', () => {
  beforeEach(() => {
    fetchMock.mockReset();
    pushMock.mockReset();
    replaceMock.mockReset();
    refreshMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);

    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/models' && method === 'GET') {
        return jsonResponse(models);
      }

      if (url === '/api/conversations' && method === 'GET') {
        return jsonResponse(conversations);
      }

      if (url === '/api/conversations/root-conversation' && method === 'GET') {
        return jsonResponse(conversationDetails['root-conversation']);
      }

      if (url === '/api/conversations/root-conversation' && method === 'PATCH') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          title?: string;
          isPinned?: boolean;
        };

        return jsonResponse({
          id: 'root-conversation',
          userId: 'user-1',
          title: body.title ?? '架构探索',
          modelId: 'openai:gpt-4.1',
          isPinned: body.isPinned ?? false,
          updatedAt: '2026-04-23T12:10:00.000Z'
        });
      }

      if (url === '/api/conversations/root-conversation' && method === 'DELETE') {
        return jsonResponse({
          deletedIds: ['root-conversation', 'branch-conversation'],
          deletedCount: 2
        });
      }

      if (url === '/api/conversations/branch-conversation' && method === 'GET') {
        return jsonResponse(conversationDetails['branch-conversation']);
      }

      if (url === '/api/conversations/branch-conversation' && method === 'PATCH') {
        const body = JSON.parse(String(init?.body ?? '{}')) as {
          title?: string;
          isPinned?: boolean;
        };

        return jsonResponse({
          id: 'branch-conversation',
          userId: 'user-1',
          title: body.title ?? '架构探索 · Claude',
          modelId: 'anthropic:claude-sonnet',
          isPinned: body.isPinned ?? false,
          updatedAt: '2026-04-23T12:11:00.000Z'
        });
      }

      if (url === '/api/conversations/branch-conversation' && method === 'DELETE') {
        return jsonResponse({
          deletedIds: ['branch-conversation'],
          deletedCount: 1
        });
      }

      if (url === '/api/conversations/root-conversation/messages' && method === 'POST') {
        return jsonResponse({
          userMessage: {
            id: 'new-user-message',
            role: 'user',
            content: '请帮我继续总结。'
          },
          assistantMessage: {
            id: 'new-assistant-message',
            role: 'assistant',
            content: '这是新的助手回复。'
          }
        }, 201);
      }

      if (url === '/api/conversations' && method === 'POST') {
        return jsonResponse(
          {
            id: 'new-root-conversation',
            title: '新的独立问题',
            modelId: 'openai:gpt-4.1',
            isPinned: false,
            sourceConversationId: null,
            updatedAt: '2026-04-23T12:40:00.000Z'
          },
          201
        );
      }

      if (url === '/api/conversations/new-root-conversation/messages' && method === 'POST') {
        return jsonResponse(
          {
            userMessage: {
              id: 'new-root-user-message',
              role: 'user',
              content: '新的独立问题'
            },
            assistantMessage: {
              id: 'new-root-assistant-message',
              role: 'assistant',
              content: '这是新独立会话的回复。'
            }
          },
          201
        );
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });
  });

  it('loads root and branch conversations and marks branch depth in the history list', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '查看会话 架构探索' })).toBeVisible();
    });

    expect(screen.getByRole('button', { name: '查看会话 架构探索 · Claude' })).toHaveAttribute(
      'data-depth',
      '1'
    );

    const historyButtons = screen.getAllByRole('button', { name: /查看会话/ });
    expect(historyButtons[0]).toHaveAccessibleName('查看会话 架构探索');
    expect(historyButtons[1]).toHaveAccessibleName('查看会话 架构探索 · Claude');
  });

  it('shows only the model name in history cards', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    const rootHistoryButton = await screen.findByRole('button', {
      name: '查看会话 架构探索'
    });

    expect(within(rootHistoryButton).getByText('GPT-4.1')).toBeVisible();
    expect(within(rootHistoryButton).queryByText('OpenAI · GPT-4.1')).not.toBeInTheDocument();
  });

  it('shows the current conversation label and only the model name in the parameter summary', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await screen.findByRole('button', { name: '参数' });

    fireEvent.click(screen.getByRole('button', { name: '参数' }));

    const panel = screen.getByRole('complementary', { name: '参数设置' });
    expect(within(panel).getByText('当前会话')).toBeVisible();
    expect(within(panel).getByText('GPT-4.1')).toBeVisible();
    expect(within(panel).queryByText('当前实验分支')).not.toBeInTheDocument();
    expect(within(panel).queryByText('OpenAI · GPT-4.1')).not.toBeInTheDocument();
  });

  it('keeps model descriptions out of the model dropdown', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await screen.findByRole('button', { name: 'GPT-4.1' });

    fireEvent.click(screen.getByRole('button', { name: 'GPT-4.1' }));

    const modelList = screen.getByLabelText('模型选择列表');
    expect(within(modelList).getByText('GPT-4.1')).toBeVisible();
    expect(within(modelList).getByText('Claude Sonnet')).toBeVisible();
    expect(within(modelList).queryByText(/适合稳定迭代/)).not.toBeInTheDocument();
    expect(within(modelList).queryByText(/适合长文/)).not.toBeInTheDocument();
    expect(within(modelList).queryByText(/OpenAI/)).not.toBeInTheDocument();
    expect(within(modelList).queryByText(/Anthropic/)).not.toBeInTheDocument();
  });

  it('normalizes max token input to 0 when cleared and replaces the leading 0 on the next digit', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await screen.findByRole('button', { name: '参数' });

    fireEvent.click(screen.getByRole('button', { name: '参数' }));

    const maxTokensInput = screen.getByLabelText('输出限制');
    fireEvent.change(maxTokensInput, {
      target: {
        value: ''
      }
    });

    expect(maxTokensInput).toHaveValue(0);

    fireEvent.change(maxTokensInput, {
      target: {
        value: '04'
      }
    });

    expect(maxTokensInput).toHaveValue(4);
  });

  it('toggles pin state and moves the branch into the pinned section', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '置顶会话 架构探索' })).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '置顶会话 架构探索' }));

    await waitFor(() => {
      expect(screen.getByLabelText('置顶会话')).toBeVisible();
    });

    expect(screen.getByRole('button', { name: '取消置顶会话 架构探索' })).toBeVisible();
  });

  it('renames a branch from the history action menu', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '更多操作 架构探索' })).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '更多操作 架构探索' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '重命名' }));

    const renameInput = screen.getByLabelText('重命名会话 架构探索');
    fireEvent.change(renameInput, {
      target: {
        value: '新的架构标题'
      }
    });
    fireEvent.keyDown(renameInput, {
      key: 'Enter',
      code: 'Enter'
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '查看会话 新的架构标题' })).toBeVisible();
    });
  });

  it('opens delete confirmation and resets to the empty state after deleting the selected tree', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '删除会话 架构探索' })).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '删除会话 架构探索' }));
    expect(screen.getByRole('dialog', { name: '删除会话' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '确认删除' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '开始对话' })).toBeVisible();
    });

    expect(screen.getByText('暂无历史会话')).toBeVisible();
  });

  it('opens and closes the full parameter panel from the top bar button', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '参数' })).toBeVisible();
    });

    expect(screen.queryByRole('complementary', { name: '参数设置' })).not.toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: '参数' });

    fireEvent.click(toggleButton);
    expect(screen.getByRole('complementary', { name: '参数设置' })).toBeVisible();

    fireEvent.click(toggleButton);
    await waitFor(() => {
      expect(
        screen.queryByRole('complementary', { name: '参数设置' })
      ).not.toBeInTheDocument();
    });
  });

  it('does not render composer tool buttons in the empty workspace state', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('消息输入框')).toBeVisible();
    });

    expect(screen.queryByRole('button', { name: '添加附件' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '打开快捷设置' })).not.toBeInTheDocument();
  });

  it('sends a message and appends the assistant response', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('消息输入框')).toBeVisible();
    });

    fireEvent.change(screen.getByLabelText('消息输入框'), {
      target: {
        value: '请帮我继续总结。'
      }
    });
    fireEvent.click(screen.getByRole('button', { name: '发送消息' }));

    await waitFor(() => {
      expect(
        within(screen.getByLabelText('消息列表')).getByText('这是新的助手回复。')
      ).toBeVisible();
    });
  });

  it('keeps existing history items after creating a new root conversation', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '查看会话 架构探索' })).toBeVisible();
    });
    expect(screen.getByRole('button', { name: '查看会话 架构探索 · Claude' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '开始新对话' }));
    fireEvent.change(screen.getByLabelText('消息输入框'), {
      target: {
        value: '新的独立问题'
      }
    });
    fireEvent.click(screen.getByRole('button', { name: '发送消息' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '查看会话 新的独立问题' })).toBeVisible();
    });

    expect(screen.getByRole('button', { name: '查看会话 架构探索' })).toBeVisible();
    expect(screen.getByRole('button', { name: '查看会话 架构探索 · Claude' })).toBeVisible();
  });

  it('sends on Enter and keeps Shift+Enter for multiline input', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByLabelText('消息输入框')).toBeVisible();
    });

    const composer = screen.getByLabelText('消息输入框');

    fireEvent.change(composer, {
      target: {
        value: '第一行'
      }
    });

    fireEvent.keyDown(composer, {
      key: 'Enter',
      code: 'Enter',
      shiftKey: true
    });

    expect(
      fetchMock.mock.calls.filter(([, init]) => (init?.method ?? 'GET') === 'POST')
    ).toHaveLength(0);

    fireEvent.keyDown(composer, {
      key: 'Enter',
      code: 'Enter'
    });

    await waitFor(() => {
      expect(
        within(screen.getByLabelText('消息列表')).getByText('这是新的助手回复。')
      ).toBeVisible();
    });
  });

  it('restores the selected branch parameters back to the model defaults', async () => {
    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '参数' })).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '参数' }));

    const prompt = screen.getByLabelText('系统提示词');
    fireEvent.change(prompt, {
      target: {
        value: '一个自定义系统提示词'
      }
    });

    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }));

    expect(screen.getByLabelText('系统提示词')).toHaveValue('openai system prompt');
  });

  it('opens the parameter panel from the top bar even when there is no conversation yet', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/models' && method === 'GET') {
        return jsonResponse(models);
      }

      if (url === '/api/conversations' && method === 'GET') {
        return jsonResponse([]);
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });

    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '参数' })).toBeVisible();
    });

    expect(screen.getByRole('heading', { name: '历史记录' })).toBeVisible();
    expect(screen.getByText('暂无历史会话')).toBeVisible();
    expect(screen.getByRole('heading', { name: '开始对话' })).toBeVisible();
    expect(screen.queryByRole('complementary', { name: '参数设置' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '参数' }));

    await waitFor(() => {
      expect(screen.getByRole('complementary', { name: '参数设置' })).toBeVisible();
    });
  });

  it('shows model list and creates the first conversation from the empty state composer', async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/models' && method === 'GET') {
        return jsonResponse(models);
      }

      if (url === '/api/conversations' && method === 'GET') {
        return jsonResponse([]);
      }

      if (url === '/api/conversations' && method === 'POST') {
        return jsonResponse(
          {
            id: 'first-conversation',
            title: '帮我做一个重构方案',
            modelId: 'openai:gpt-4.1',
            isPinned: false,
            sourceConversationId: null,
            updatedAt: '2026-04-23T12:30:00.000Z'
          },
          201
        );
      }

      if (url === '/api/conversations/first-conversation/messages' && method === 'POST') {
        return jsonResponse(
          {
            userMessage: {
              id: 'first-user-message',
              role: 'user',
              content: '帮我做一个重构方案'
            },
            assistantMessage: {
              id: 'first-assistant-message',
              role: 'assistant',
              content: '这是第一条会话的回复。'
            }
          },
          201
        );
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });

    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '开始对话' })).toBeVisible();
    });

    expect(screen.getByLabelText('消息输入框')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'GPT-4.1' }));
    expect(screen.getByLabelText('模型选择列表')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Claude Sonnet/ }));

    fireEvent.change(screen.getByLabelText('消息输入框'), {
      target: {
        value: '帮我做一个重构方案'
      }
    });
    fireEvent.click(screen.getByRole('button', { name: '发送消息' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '查看会话 帮我做一个重构方案' })).toBeVisible();
    });

    expect(
      within(screen.getByLabelText('消息列表')).getByText('这是第一条会话的回复。')
    ).toBeVisible();
  });
});
