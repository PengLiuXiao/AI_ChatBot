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
    eyebrow: '欢迎回来',
    title: '继续你的对话',
    lead: '登录单人工作区，继续比较模型、延展上下文与管理会话分支。',
    button: '登录工作区',
    submitPath: '/api/auth/login',
    footerCopy: '还没有账号？',
    footerCta: '立即注册',
    footerHref: '/register',
    navCta: '创建账户',
    navHref: '/register',
    footerNote: '登录后进入私有工作区'
  },
  register: {
    eyebrow: '创建私有工作区',
    title: '开始多模型对话',
    lead: '创建账户后，即可在一个工作区中管理模型、会话与分支。',
    button: '创建账户',
    submitPath: '/api/auth/register',
    footerCopy: '已经有账号？',
    footerCta: '返回登录',
    footerHref: '/login',
    navCta: '已有账户',
    navHref: '/login',
    footerNote: '账户创建后进入私有工作区'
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

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setErrorMessage('请输入有效的邮箱地址。');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('密码至少需要 8 个字符。');
      return;
    }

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
    <div className={styles.page}>
      <nav className={styles.nav} aria-label="认证导航">
        <Link className={styles.brand} href="/" aria-label="返回 LLM 对话平台">
          <span className={styles.brandMark} aria-hidden="true">L</span>
          <span>LLM 对话平台</span>
        </Link>
        <Link className={styles.navLink} href={copy.navHref}>{copy.navCta}</Link>
      </nav>

      <main className={styles.main}>
        <section className={styles.auth} aria-labelledby={`${mode}-title`}>
          <p className={styles.eyebrow}>{copy.eyebrow}</p>
          <h1 id={`${mode}-title`} className={styles.title}>{copy.title}</h1>
          <p className={styles.lead}>{copy.lead}</p>

          <form className={styles.card} onSubmit={handleSubmit} noValidate>
            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor={`${mode}-email`}>
                邮箱
              </label>
              <input
                id={`${mode}-email`}
                className={styles.field}
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label} htmlFor={`${mode}-password`}>
                密码
              </label>
              <input
                id={`${mode}-password`}
                className={styles.field}
                type="password"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                placeholder={mode === 'login' ? '输入密码' : '至少 8 个字符'}
                minLength={8}
                required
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
            <p className={styles.switchCopy}>
              {copy.footerCopy}{' '}
              <Link className={styles.footerLink} href={copy.footerHref}>{copy.footerCta}</Link>
            </p>
          </form>
        </section>
      </main>

      <footer className={styles.footer}>
        <span>LLM 对话平台 · 单人多模型工作台</span>
        <span>{copy.footerNote}</span>
      </footer>
    </div>
  );
}
