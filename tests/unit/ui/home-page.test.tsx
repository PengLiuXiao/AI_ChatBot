import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn()
}));

vi.mock('next/navigation', () => ({
  redirect: redirectMock
}));

import HomePage from '@/app/page';

describe('HomePage', () => {
  beforeEach(() => {
    redirectMock.mockReset();
  });

  it('redirects visitors to the workspace route', () => {
    HomePage();

    expect(redirectMock).toHaveBeenCalledWith('/workspace');
  });
});
