'use client';

import React from 'react';

import styles from './workspace-shell.module.css';

type WorkspaceComposerProps = {
  value: string;
  isSending: boolean;
  errorMessage: string | null;
  onChange: (value: string) => void;
  onSend: () => void;
};

export function WorkspaceComposer({
  value,
  isSending,
  errorMessage,
  onChange,
  onSend
}: WorkspaceComposerProps) {
  return (
    <div className={styles.composer}>
      <div className={styles.composerLabel}>继续当前分支对话</div>
      <textarea
        aria-label="消息输入框"
        className={styles.composerField}
        placeholder="输入你想继续验证的问题、提示词方向或比较目标。"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <div className={styles.composerActions}>
        <p className={styles.hint}>模型切换会派生新分支，因此每个分支都能独立保留自己的上下文和参数。</p>
        <button
          type="button"
          aria-label="发送消息"
          className={styles.sendButton}
          disabled={isSending || value.trim().length === 0}
          onClick={onSend}
        >
          {isSending ? '发送中...' : '发送消息'}
        </button>
      </div>
      {errorMessage ? <p className={styles.error}>{errorMessage}</p> : null}
    </div>
  );
}
