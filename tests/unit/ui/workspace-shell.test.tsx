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
const encoder = new TextEncoder();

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

function encodeSseEvent(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function messageStreamResponse(
  userMessage: { id: string; role: 'user'; content: string },
  assistantMessage: { id: string; role: 'assistant'; content: string }
) {
  return Promise.resolve(
    new Response(
      [
        encodeSseEvent('user_message', { message: userMessage }),
        encodeSseEvent('assistant_delta', { delta: assistantMessage.content }),
        encodeSseEvent('assistant_done', { message: assistantMessage })
      ].join(''),
      {
        status: 200,
        headers: {
          'content-type': 'text/event-stream'
        }
      }
    )
  );
}

function deferredMessageStreamResponse() {
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null;
  const response = Promise.resolve(
    new Response(
      new ReadableStream<Uint8Array>({
        start(nextController) {
          controller = nextController;
        }
      }),
      {
        status: 200,
        headers: {
          'content-type': 'text/event-stream'
        }
      }
    )
  );

  return {
    response,
    enqueue(event: string, data: unknown) {
      controller?.enqueue(encoder.encode(encodeSseEvent(event, data)));
    },
    close() {
      controller?.close();
    }
  };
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

      if (url === '/api/conversations/root-conversation/branch' && method === 'POST') {
        return jsonResponse(
          {
            conversation: {
              id: 'second-claude-branch',
              title: '架构探索 · Claude Sonnet',
              userId: 'user-1',
              modelId: 'anthropic:claude-sonnet',
              sourceConversationId: 'root-conversation',
              updatedAt: '2026-04-23T12:20:00.000Z'
            },
            messages: conversationDetails['root-conversation'].messages
          },
          201
        );
      }

      if (url === '/api/conversations/root-conversation/messages' && method === 'POST') {
        return messageStreamResponse(
          {
            id: 'new-user-message',
            role: 'user',
            content: '请帮我继续总结。'
          },
          {
            id: 'new-assistant-message',
            role: 'assistant',
            content: '这是新的助手回复。'
          }
        );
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
        return messageStreamResponse(
          {
            id: 'new-root-user-message',
            role: 'user',
            content: '新的独立问题'
          },
          {
            id: 'new-root-assistant-message',
            role: 'assistant',
            content: '这是新独立会话的回复。'
          }
        );
      }

      return Promise.reject(new Error(`Unhandled fetch: ${method} ${url}`));
    });
  });

  it('loads a flat history list and exposes branch source on hover and focus', async () => {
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

    expect(screen.queryByText('根会话')).not.toBeInTheDocument();
    expect(screen.queryByText(/分支 1/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /此会话分叉自 架构探索/ })).toBeVisible();

    const sourceTrigger = screen.getByRole('button', { name: '此会话分叉自 架构探索' });
    fireEvent.mouseEnter(sourceTrigger);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('分叉自：架构探索');
    fireEvent.mouseLeave(sourceTrigger);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.focus(sourceTrigger);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('分叉自：架构探索');
    fireEvent.keyDown(sourceTrigger, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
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

    await screen.findByRole('button', {
      name: '查看会话 架构探索'
    });

    const history = screen.getByLabelText('会话历史');
    expect(within(history).getAllByText('GPT-4.1')[0]).toBeVisible();
    expect(within(history).queryByText('OpenAI · GPT-4.1')).not.toBeInTheDocument();
  });

  it('opens the parameter drawer with the current model parameters', async () => {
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

    const panel = screen.getByRole('dialog', { name: '参数设置' });
    expect(within(panel).getByRole('heading', { name: '上下文' })).toBeVisible();
    expect(within(panel).getByLabelText('系统提示词')).toHaveValue('openai system prompt');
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

  it('creates a new branch even when the source already has a branch for that model', async () => {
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
    fireEvent.click(screen.getByRole('menuitem', { name: /Claude Sonnet/ }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/conversations/root-conversation/branch',
        expect.objectContaining({ method: 'POST' })
      );
    });
    expect(
      screen.getByRole('button', { name: '查看会话 架构探索 · Claude Sonnet' })
    ).toHaveAttribute('aria-current', 'true');
    expect(screen.getAllByRole('button', { name: /此会话分叉自 架构探索/ })).toHaveLength(2);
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

    const maxTokensInput = screen.getByLabelText('最大 Token');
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
      expect(screen.getByRole('button', { name: '架构探索的会话操作' })).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '架构探索的会话操作' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '置顶' }));

    await waitFor(() => {
      expect(screen.getByLabelText('置顶会话')).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '架构探索的会话操作' }));
    expect(screen.getByRole('menuitem', { name: '取消置顶' })).toBeVisible();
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
      expect(screen.getByRole('button', { name: '架构探索的会话操作' })).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '架构探索的会话操作' }));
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
    expect(
      screen.getByRole('button', { name: '此会话分叉自 新的架构标题' })
    ).toBeVisible();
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
      expect(screen.getByRole('button', { name: '架构探索的会话操作' })).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: '架构探索的会话操作' }));
    fireEvent.click(screen.getByRole('menuitem', { name: '删除' }));
    expect(screen.getByRole('dialog', { name: '删除会话' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '确认删除' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: '从一个问题开始' })).toBeVisible();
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

    expect(screen.queryByRole('dialog', { name: '参数设置' })).not.toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: '参数' });

    fireEvent.click(toggleButton);
    expect(screen.getByRole('dialog', { name: '参数设置' })).toBeVisible();

    fireEvent.click(toggleButton);
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: '参数设置' })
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

  it('clears the composer immediately and shows an assistant loading state while streaming', async () => {
    const messageStream = deferredMessageStreamResponse();
    const baseFetchImplementation = fetchMock.getMockImplementation();

    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url === '/api/conversations/root-conversation/messages' && method === 'POST') {
        return messageStream.response;
      }

      return baseFetchImplementation?.(input, init);
    });

    render(
      <WorkspaceShell
        currentUser={{
          id: 'user-1',
          email: 'alice@example.com'
        }}
      />
    );

    const composer = await screen.findByLabelText('消息输入框');

    fireEvent.change(composer, {
      target: {
        value: '请帮我继续总结。'
      }
    });
    fireEvent.keyDown(composer, {
      key: 'Enter',
      code: 'Enter'
    });

    await waitFor(() => {
      expect(composer).toHaveValue('');
    });
    expect(within(screen.getByLabelText('消息列表')).getByText('请帮我继续总结。')).toBeVisible();
    expect(screen.getByLabelText('正在生成回答')).toBeVisible();

    messageStream.enqueue('user_message', {
      message: {
        id: 'stream-user-message',
        role: 'user',
        content: '请帮我继续总结。'
      }
    });
    messageStream.enqueue('assistant_delta', {
      delta: '流式'
    });
    messageStream.enqueue('assistant_delta', {
      delta: '回复'
    });
    messageStream.enqueue('assistant_done', {
      message: {
        id: 'stream-assistant-message',
        role: 'assistant',
        content: '流式回复'
      }
    });
    messageStream.close();

    await waitFor(() => {
      expect(within(screen.getByLabelText('消息列表')).getByText('流式回复')).toBeVisible();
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

    fireEvent.click(screen.getByRole('button', { name: '新建会话' }));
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

    expect(screen.getByLabelText('会话历史')).toBeVisible();
    expect(screen.getByText('暂无历史会话')).toBeVisible();
    expect(screen.getByRole('heading', { name: '从一个问题开始' })).toBeVisible();
    expect(screen.queryByRole('dialog', { name: '参数设置' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '参数' }));

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: '参数设置' })).toBeVisible();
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
        return messageStreamResponse(
          {
            id: 'first-user-message',
            role: 'user',
            content: '帮我做一个重构方案'
          },
          {
            id: 'first-assistant-message',
            role: 'assistant',
            content: '这是第一条会话的回复。'
          }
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
      expect(screen.getByRole('heading', { name: '从一个问题开始' })).toBeVisible();
    });

    expect(screen.getByLabelText('消息输入框')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'GPT-4.1' }));
    expect(screen.getByLabelText('模型选择列表')).toBeVisible();
    fireEvent.click(screen.getByRole('menuitem', { name: /Claude Sonnet/ }));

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
