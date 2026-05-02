'use client';

import React from 'react';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceChatViewProps = {
  branch: WorkspaceBranch;
};

const roleLabelMap = {
  system: 'SYSTEM',
  user: 'USER',
  assistant: 'ASSISTANT'
} as const;

export function WorkspaceChatView({ branch }: WorkspaceChatViewProps) {
  return (
    <div className={styles.messages} aria-label="消息列表">
      {branch.messages.map((message) => {
        const isUser = message.role === 'user';

        return (
          <article
            key={message.id}
            className={[
              styles.message,
              isUser ? styles.messageUser : styles.messageAssistant
            ].join(' ').trim()}
          >
            <div className={styles.messageMeta}>{roleLabelMap[message.role]}</div>
            <div className={styles.messageBubble}>{message.content}</div>
          </article>
        );
      })}
    </div>
  );
}
