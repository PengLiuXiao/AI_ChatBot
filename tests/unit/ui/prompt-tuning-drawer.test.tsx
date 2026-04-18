// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import WorkspacePage from '@/app/(studio)/workspace/page';

describe('WorkspacePage', () => {
  it('renders the default branch and selected model while keeping the inspector closed', () => {
    render(<WorkspacePage />);

    expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment');
    expect(
      screen.getByRole('button', { name: '切换到 OpenAI GPT-4.1' })
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('complementary', { name: '提示调优面板' })).not.toBeInTheDocument();
  });

  it('updates the active branch when selecting another branch in the map', () => {
    render(<WorkspacePage />);

    fireEvent.click(screen.getByRole('button', { name: '查看分支 Tone Pass' }));

    expect(screen.getByLabelText('当前分支')).toHaveTextContent('Tone Pass');
    expect(screen.getByRole('heading', { name: 'Tone Pass' })).toBeVisible();
  });

  it('creates and reuses a derived branch when switching to another model', () => {
    render(<WorkspacePage />);

    expect(screen.getAllByRole('button', { name: /查看分支 / })).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' }));

    expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment · Claude Sonnet');
    expect(screen.getAllByRole('button', { name: /查看分支 / })).toHaveLength(4);

    fireEvent.click(screen.getByRole('button', { name: '查看分支 Search Experiment' }));
    fireEvent.click(screen.getByRole('button', { name: '切换到 Anthropic Claude Sonnet' }));

    expect(screen.getByLabelText('当前分支')).toHaveTextContent('Search Experiment · Claude Sonnet');
    expect(screen.getAllByRole('button', { name: /查看分支 / })).toHaveLength(4);
  });

  it('persists prompt tuning per branch', () => {
    render(<WorkspacePage />);

    fireEvent.click(screen.getByRole('button', { name: '打开提示调优' }));
    fireEvent.change(screen.getByLabelText('系统提示词'), {
      target: { value: '为搜索实验分支保持检索优先。' }
    });
    fireEvent.change(screen.getByLabelText('温度'), {
      target: { value: '1.1' }
    });

    fireEvent.click(screen.getByRole('button', { name: '查看分支 Tone Pass' }));

    expect(screen.getByLabelText('系统提示词')).toHaveValue(
      'You are a helpful assistant that thinks in branches.'
    );
    expect(screen.getByLabelText('温度')).toHaveValue(0.7);

    fireEvent.click(screen.getByRole('button', { name: '查看分支 Search Experiment' }));

    expect(screen.getByLabelText('系统提示词')).toHaveValue('为搜索实验分支保持检索优先。');
    expect(screen.getByLabelText('温度')).toHaveValue(1.1);
  });

  it('opens and closes the inspector from the toolbar and keyboard', () => {
    render(<WorkspacePage />);

    fireEvent.click(screen.getByRole('button', { name: '打开提示调优' }));
    expect(screen.getByRole('complementary', { name: '提示调优面板' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: '关闭提示调优' }));
    expect(screen.queryByRole('complementary', { name: '提示调优面板' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '打开提示调优' }));
    fireEvent.keyDown(window, { key: 'Escape' });

    expect(screen.queryByRole('complementary', { name: '提示调优面板' })).not.toBeInTheDocument();
  });
});
