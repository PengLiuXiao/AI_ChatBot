'use client';

import React from 'react';

import styles from './workspace-shell.module.css';

type WorkspaceComposerProps = {
  value: string;
  isSending: boolean;
  errorMessage: string | null;
  onChange: (value: string) => void;
  onSend: () => void;
  label?: string;
  hint?: string;
  placeholder?: string;
  submitLabel?: string;
  submitAriaLabel?: string;
};

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.sendIcon}>
      <path
        d="M4 11.5L19.5 4.5L14 20L11 13L4 11.5Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.9"
      />
    </svg>
  );
}

export function WorkspaceComposer({
  value,
  isSending,
  errorMessage,
  onChange,
  onSend,
  label = '',
  hint = '',
  placeholder = '',
  submitLabel = '发送消息',
  submitAriaLabel = submitLabel
}: WorkspaceComposerProps) {
  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) {
      return;
    }

    event.preventDefault();

    if (isSending || value.trim().length === 0) {
      return;
    }

    onSend();
  }

  return (
    <div className={styles.composerArea}>
      {errorMessage ? <p className={styles.error}>{errorMessage}</p> : null}
      <div className={styles.composerSurface}>
        {label ? <label className={styles.srOnly}>{label}</label> : null}
        <textarea
          aria-label="消息输入框"
          className={styles.composerField}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className={styles.composerFooterBar}>
          <p className={styles.composerHint}>{hint || '内容仅保存在当前会话或分支'}</p>
          <button
            type="button"
            aria-label={submitAriaLabel}
            aria-busy={isSending}
            className={styles.sendButton}
            disabled={isSending || value.trim().length === 0}
            onClick={onSend}
          >
            <span>{isSending ? '发送中' : submitLabel}</span>
            <SendIcon />
          </button>
        </div>
      </div>
    </div>
  );
}
