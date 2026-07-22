// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { WorkspaceChatView } from '@/components/workspace/workspace-chat-view';
import type { WorkspaceBranch } from '@/components/workspace/workspace-types';

const branch: WorkspaceBranch = {
  id: 'conversation-1',
  title: '情绪支持',
  summary: '一些建议。',
  parentId: null,
  sourceConversationTitle: null,
  modelId: 'deepseek:chat',
  isPinned: false,
  modelProviderName: 'DeepSeek',
  modelDisplayName: 'DeepSeek Chat (V3)',
  updatedAt: '2026-05-02T23:59:00.000Z',
  parameters: {
    systemPrompt: 'You are a helpful assistant.',
    temperature: 0.7,
    topP: 1,
    maxTokens: 4096
  },
  messages: [
    {
      id: 'user-message',
      role: 'user',
      content: '你好，我最近有点烦，该怎么办？'
    },
    {
      id: 'assistant-message',
      role: 'assistant',
      content:
        '你好！听到你最近有点烦，我很理解。以下是一些建议： 1. **先停下来，深呼吸** 慢慢吸气。 2. **找到烦躁的源头** 试着问问自己。'
    }
  ]
};

describe('WorkspaceChatView', () => {
  it('renders assistant markdown as formatted content without visible markdown markers', () => {
    render(<WorkspaceChatView branch={branch} />);

    const messageList = screen.getByLabelText('消息列表');
    expect(within(messageList).getByText('先停下来，深呼吸')).toBeVisible();
    expect(within(messageList).getByText('找到烦躁的源头')).toBeVisible();
    expect(within(messageList).getByRole('list')).toBeVisible();
    expect(messageList).not.toHaveTextContent('**');
  });

  it('renders a loading indicator for a streaming assistant message before content arrives', () => {
    const streamingMessage = {
      id: 'streaming-assistant-message',
      role: 'assistant' as const,
      content: '',
      status: 'streaming' as const
    };

    render(
      <WorkspaceChatView
        branch={{
          ...branch,
          messages: [branch.messages[0], streamingMessage]
        }}
      />
    );

    expect(screen.getByLabelText('正在生成回答')).toBeVisible();
  });
});
