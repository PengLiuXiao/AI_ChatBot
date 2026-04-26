import { beforeEach, describe, expect, it, vi } from 'vitest';

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn()
}));
const { getSessionUserFromCookiesMock } = vi.hoisted(() => ({
  getSessionUserFromCookiesMock: vi.fn()
}));

vi.mock('next/navigation', () => ({
  redirect: redirectMock
}));

vi.mock('@/lib/auth/current-user', () => ({
  getSessionUserFromCookies: getSessionUserFromCookiesMock
}));

import HomePage from '@/app/page';

describe('HomePage', () => {
  beforeEach(() => {
    redirectMock.mockReset();
    getSessionUserFromCookiesMock.mockReset();
  });

  it('redirects logged-in visitors to the workspace route', async () => {
    getSessionUserFromCookiesMock.mockResolvedValue({
      id: 'user-1',
      email: 'alice@example.com'
    });

    await HomePage();
    expect(redirectMock).toHaveBeenCalledWith('/workspace');
  });

  it('redirects guests to the login route', async () => {
    getSessionUserFromCookiesMock.mockResolvedValue(null);

    await HomePage();

    expect(redirectMock).toHaveBeenCalledWith('/login');
  });
});
