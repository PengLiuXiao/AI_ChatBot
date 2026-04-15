// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import WorkspacePage from '@/app/(studio)/workspace/page';

describe('WorkspacePage prompt tuning drawer', () => {
  it('hides System Prompt by default', () => {
    render(<WorkspacePage />);

    expect(screen.queryByLabelText('System Prompt')).not.toBeInTheDocument();
  });

  it('shows the drawer after clicking Prompt Tuning', () => {
    render(<WorkspacePage />);

    fireEvent.click(screen.getByRole('button', { name: 'Prompt Tuning' }));

    expect(screen.getByLabelText('System Prompt')).toBeVisible();
    expect(screen.getByRole('complementary', { name: 'Prompt Tuning' })).toHaveAttribute(
      'data-side',
      'right'
    );
  });
});
