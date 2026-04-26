'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useState } from 'react';

import styles from './auth-form.module.css';

type AuthFormMode = 'login' | 'register';

type AuthFormProps = {
  mode: AuthFormMode;
};

type ApiErrorResponse = {
  error?: string;
};

const modeCopy = {
  login: {
    title: '登录您的账号',
    subtitle: '欢迎回来，即刻开始多模型智能对话',
    button: '登录',
    submitPath: '/api/auth/login',
    footerCopy: '还没有账号？',
    footerCta: '立即注册',
    footerHref: '/register'
  },
  register: {
    title: '注册您的账号',
    subtitle: '创建一个新的工作空间，开始分支式对话体验',
    button: '注册',
    submitPath: '/api/auth/register',
    footerCopy: '已经有账号？',
    footerCta: '立即登录',
    footerHref: '/login'
  }
} as const;

function mapErrorMessage(mode: AuthFormMode, errorCode: string | null) {
  if (mode === 'login') {
    if (errorCode === 'INVALID_CREDENTIALS') {
      return '邮箱或密码错误，请重新输入。';
    }

    return '登录失败，请稍后重试。';
  }

  if (errorCode === 'EMAIL_EXISTS') {
    return '该邮箱已经注册，请直接登录。';
  }

  return '注册失败，请稍后重试。';
}

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const copy = modeCopy[mode];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setIsSubmitting(true);
      setErrorMessage(null);

      const response = await fetch(copy.submitPath, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          email,
          password
        })
      });

      if (!response.ok) {
        let errorCode: string | null = null;

        try {
          const body = (await response.json()) as ApiErrorResponse;
          errorCode = typeof body.error === 'string' ? body.error : null;
        } catch {
          errorCode = null;
        }

        setErrorMessage(mapErrorMessage(mode, errorCode));
        return;
      }

      router.push(mode === 'login' ? '/workspace' : '/login?registered=1');
      router.refresh();
    } catch {
      setErrorMessage(mapErrorMessage(mode, null));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <div className={styles.brand}>
          <div className={styles.brandBadge}>聊</div>
          <div className={styles.brandTitle}>大模型体验平台</div>
        </div>

        <section className={styles.card} aria-label={copy.title}>
          <div className={styles.header}>
            <h1 className={styles.title}>{copy.title}</h1>
            <p className={styles.subtitle}>{copy.subtitle}</p>
          </div>

          <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor={`${mode}-email`}>
                电子邮箱
              </label>
              <input
                id={`${mode}-email`}
                className={styles.field}
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <div className={styles.fieldLabelRow}>
                <label className={styles.label} htmlFor={`${mode}-password`}>
                  密码
                </label>
                {mode === 'login' ? (
                  <span className={styles.ghostLink}>暂不支持找回密码</span>
                ) : null}
              </div>
              <input
                id={`${mode}-password`}
                className={styles.field}
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder="请输入您的密码"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </div>

            {errorMessage ? <p className={styles.error}>{errorMessage}</p> : null}

            <button
              className={styles.submitButton}
              type="submit"
              disabled={isSubmitting || !email.trim() || !password.trim()}
            >
              {isSubmitting ? '提交中...' : copy.button}
            </button>
          </form>

          <div className={styles.footer}>
            <span>{copy.footerCopy}</span>
            <Link className={styles.footerLink} href={copy.footerHref}>
              {copy.footerCta}
            </Link>
          </div>
        </section>

        <div className={styles.legal}>
          <span>© 2026 大模型体验平台. 保留所有权利。</span>
          <span>隐私政策 · 服务条款 · 帮助中心</span>
        </div>
      </div>
    </main>
  );
}
