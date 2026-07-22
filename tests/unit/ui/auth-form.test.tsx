// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import React from 'react';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const pushMock = vi.fn();
const fetchMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock
  })
}));

import { AuthForm } from '@/components/auth/auth-form';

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

describe('AuthForm', () => {
  beforeEach(() => {
    pushMock.mockReset();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  it('submits login credentials and routes to the workspace on success', async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      user: {
        id: 'user-1',
        email: 'alice@example.com'
      }
    }));

    render(<AuthForm mode="login" />);

    fireEvent.change(screen.getByLabelText('邮箱'), {
      target: {
        value: 'alice@example.com'
      }
    });
    fireEvent.change(screen.getByLabelText('密码'), {
      target: {
        value: 'password123'
      }
    });
    fireEvent.click(screen.getByRole('button', { name: '登录工作区' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.any(Object));
    });
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/workspace');
    });
  });

  it('submits registration credentials and routes to the login page on success', async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      user: {
        id: 'user-2',
        email: 'new@example.com'
      }
    }, 201));

    render(<AuthForm mode="register" />);

    fireEvent.change(screen.getByLabelText('邮箱'), {
      target: {
        value: 'new@example.com'
      }
    });
    fireEvent.change(screen.getByLabelText('密码'), {
      target: {
        value: 'password123'
      }
    });
    fireEvent.click(screen.getByRole('button', { name: '创建账户' }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('/api/auth/register', expect.any(Object));
    });
    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/login?registered=1');
    });
  });

  it('shows backend error text when login fails', async () => {
    fetchMock.mockResolvedValue(jsonResponse({
      error: 'INVALID_CREDENTIALS'
    }, 401));

    render(<AuthForm mode="login" />);

    fireEvent.change(screen.getByLabelText('邮箱'), {
      target: {
        value: 'alice@example.com'
      }
    });
    fireEvent.change(screen.getByLabelText('密码'), {
      target: {
        value: 'wrong-password'
      }
    });
    fireEvent.click(screen.getByRole('button', { name: '登录工作区' }));

    await waitFor(() => {
      expect(screen.getByText('邮箱或密码错误，请重新输入。')).toBeVisible();
    });
  });
});
