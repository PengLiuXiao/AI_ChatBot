'use client';

import React, { useEffect } from 'react';

import type { StudioParameters } from './workspace-types';
import styles from './prompt-tuning-drawer.module.css';

type PromptTuningDrawerProps = {
  isOpen: boolean;
  parameters: StudioParameters;
  onClose: () => void;
  onChange: (parameters: StudioParameters) => void;
};

function parseNumber(value: string, fallback: number): number {
  const nextValue = Number(value);

  return Number.isFinite(nextValue) ? nextValue : fallback;
}

export function PromptTuningDrawer({
  isOpen,
  parameters,
  onClose,
  onChange
}: PromptTuningDrawerProps) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);

    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className={styles.root}>
      <button
        type="button"
        aria-label="关闭提示调优遮罩"
        className={styles.scrim}
        onClick={onClose}
      />
      <aside className={styles.panel} data-side="right" aria-label="提示调优面板">
        <div className={styles.header}>
          <div>
            <div className={styles.eyebrow}>Branch Inspector</div>
            <h3 className={styles.title}>提示调优</h3>
            <p className={styles.copy}>当前分支的提示词和采样参数会被单独保存，方便你回到任意分支继续对比。</p>
          </div>
          <button
            type="button"
            aria-label="关闭提示调优"
            className={styles.closeButton}
            onClick={onClose}
          >
            关闭
          </button>
        </div>

        <p className={styles.tip}>切换模型会派生新分支，但不会覆盖当前分支已经调好的参数。</p>

        <div className={styles.fieldGroup}>
          <label className={styles.field}>
            系统提示词
            <textarea
              aria-label="系统提示词"
              value={parameters.systemPrompt}
              onChange={(event) =>
                onChange({
                  ...parameters,
                  systemPrompt: event.target.value
                })
              }
            />
          </label>

          <div className={styles.metrics}>
            <label className={styles.field}>
              温度
              <input
                aria-label="温度"
                type="number"
                min="0"
                max="2"
                step="0.1"
                value={parameters.temperature}
                onChange={(event) =>
                  onChange({
                    ...parameters,
                    temperature: parseNumber(event.target.value, parameters.temperature)
                  })
                }
              />
            </label>

            <label className={styles.field}>
              Top P
              <input
                aria-label="Top P"
                type="number"
                min="0"
                max="1"
                step="0.01"
                value={parameters.topP}
                onChange={(event) =>
                  onChange({
                    ...parameters,
                    topP: parseNumber(event.target.value, parameters.topP)
                  })
                }
              />
            </label>

            <label className={styles.field}>
              最大 Tokens
              <input
                aria-label="最大 Tokens"
                type="number"
                min="1"
                step="1"
                value={parameters.maxTokens}
                onChange={(event) =>
                  onChange({
                    ...parameters,
                    maxTokens: parseNumber(event.target.value, parameters.maxTokens)
                  })
                }
              />
            </label>
          </div>
        </div>
      </aside>
    </div>
  );
}
