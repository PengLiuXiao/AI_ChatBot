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

export function WorkspaceComposer({
  value,
  isSending,
  errorMessage,
  onChange,
  onSend,
  label = '继续当前分支对话',
  hint = '模型切换会派生新分支，因此每个分支都能独立保留自己的上下文和参数。',
  placeholder = '输入你想继续验证的问题、提示词方向或比较目标。',
  submitLabel = '发送消息',
  submitAriaLabel = submitLabel
}: WorkspaceComposerProps) {
  return (
    <div className={styles.composer}>
      <div className={styles.composerLabel}>{label}</div>
      <textarea
        aria-label="消息输入框"
        className={styles.composerField}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className={styles.composerActions}>
        <p className={styles.hint}>{hint}</p>
        <button
          type="button"
          aria-label={submitAriaLabel}
          className={styles.sendButton}
          disabled={isSending || value.trim().length === 0}
          onClick={onSend}
        >
          {isSending ? '发送中...' : submitLabel}
        </button>
      </div>
      {errorMessage ? <p className={styles.error}>{errorMessage}</p> : null}
    </div>
  );
}
