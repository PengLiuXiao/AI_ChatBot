// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { WorkspaceHistory } from '@/components/workspace/workspace-history';
import type { WorkspaceBranch } from '@/components/workspace/workspace-types';

function createBranch(overrides: Partial<WorkspaceBranch>): WorkspaceBranch {
  return {
    id: 'root',
    title: '根会话',
    summary: '摘要',
    parentId: null,
    sourceConversationTitle: null,
    modelId: 'model-1',
    isPinned: false,
    modelProviderName: 'Provider',
    modelDisplayName: 'Model 1',
    messages: [],
    parameters: {
      systemPrompt: '',
      temperature: 0.7,
      topP: 0.9,
      maxTokens: 2048
    },
    updatedAt: '2026-07-22T08:00:00.000Z',
    ...overrides
  };
}

describe('WorkspaceHistory', () => {
  it('orders recent conversations by update time without rendering tree depth', () => {
    render(
      <WorkspaceHistory
        branches={[
          createBranch({ id: 'older', title: '较早会话', updatedAt: '2026-07-20T08:00:00.000Z' }),
          createBranch({ id: 'newer', title: '最新会话', updatedAt: '2026-07-22T08:00:00.000Z' })
        ]}
        selectedBranchId="newer"
        pendingBranchId={null}
        isOpen={false}
        isInteractive
        onSelectBranch={vi.fn()}
        onCreateConversation={vi.fn()}
        onTogglePin={vi.fn()}
        onRenameBranch={vi.fn()}
        onRequestDelete={vi.fn()}
      />
    );

    const newest = screen.getByRole('button', { name: '查看会话 最新会话' });
    const older = screen.getByRole('button', { name: '查看会话 较早会话' });
    expect(newest.compareDocumentPosition(older) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByText('根会话', { selector: 'span' })).not.toBeInTheDocument();
    expect(screen.queryByText(/分支 \d/)).not.toBeInTheDocument();
  });

  it('keeps one branch icon visible for a long title and falls back when the source is unavailable', () => {
    const longTitle = '这是一个非常长而且需要在历史栏中被截断但不能挤掉分叉图标的会话标题';

    render(
      <WorkspaceHistory
        branches={[
          createBranch({
            id: 'orphan',
            title: longTitle,
            parentId: 'missing-parent',
            sourceConversationTitle: null
          })
        ]}
        selectedBranchId="orphan"
        pendingBranchId={null}
        isOpen={false}
        isInteractive
        onSelectBranch={vi.fn()}
        onCreateConversation={vi.fn()}
        onTogglePin={vi.fn()}
        onRenameBranch={vi.fn()}
        onRequestDelete={vi.fn()}
      />
    );

    expect(screen.getByRole('button', { name: `查看会话 ${longTitle}` })).toBeVisible();
    const trigger = screen.getByRole('button', { name: '源会话不可用' });
    expect(trigger).toBeVisible();
    expect(screen.getAllByRole('button', { name: '源会话不可用' })).toHaveLength(1);

    fireEvent.focus(trigger);
    expect(screen.getByRole('tooltip')).toHaveTextContent('源会话不可用');
  });
});
