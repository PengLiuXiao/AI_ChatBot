'use client';

import React from 'react';

import { ModelSwitcher } from './model-switcher';
import type { StudioBranch, StudioModel } from './workspace-types';
import styles from './chat-panel.module.css';

type ChatPanelProps = {
  branch: StudioBranch;
  models: StudioModel[];
  onSelectModel: (modelId: string) => void;
  onOpenPromptTuning: () => void;
};

const roleLabelMap = {
  system: '系统',
  user: '用户',
  assistant: '助手'
} as const;

export function ChatPanel({
  branch,
  models,
  onSelectModel,
  onOpenPromptTuning
}: ChatPanelProps) {
  const activeModel = models.find((model) => model.id === branch.modelId);

  return (
    <section className={styles.panel} aria-label="会话面板">
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <div>
            <div className={styles.eyebrow}>当前分支</div>
            <h2 className={styles.title}>{branch.title}</h2>
            <p className={styles.summary}>{branch.summary}</p>
          </div>
          <div className={styles.toolbar}>
            <span className={styles.pill}>当前模型：{activeModel?.provider} {activeModel?.name}</span>
            <button
              type="button"
              aria-label="打开提示调优"
              className={styles.button}
              onClick={onOpenPromptTuning}
            >
              提示调优
            </button>
          </div>
        </div>

        <ModelSwitcher
          models={models}
          selectedModelId={branch.modelId}
          onSelectModel={onSelectModel}
        />
      </div>

      <div className={styles.messages} aria-label="会话记录">
        {branch.messages.map((message) => (
          <article key={message.id} className={styles.message}>
            <div className={styles.messageMeta}>{roleLabelMap[message.role]}</div>
            <p className={styles.messageText}>{message.content}</p>
          </article>
        ))}
      </div>

      <div className={styles.composer} aria-label="消息编辑器">
        <div className={styles.composerLabel}>下一步提问</div>
        <textarea
          aria-label="消息输入框"
          className={styles.composerTextarea}
          placeholder="继续描述你要在当前分支验证的想法。"
          defaultValue="试着切换模型，观察左侧分支栈如何追加一个可对比的新分支。"
        />
        <div className={styles.composerActions}>
          <p className={styles.hint}>模型切换会派生新分支，因此每个分支都能保留自己的提示词与对话上下文。</p>
          <button type="button" className={styles.sendButton} disabled>
            发送（即将开放）
          </button>
        </div>
      </div>
    </section>
  );
}
