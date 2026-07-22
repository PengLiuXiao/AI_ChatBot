'use client';

import React, { useEffect, useRef, useState } from 'react';

import type {
  WorkspaceBranch,
  WorkspaceModel,
  WorkspaceParameters
} from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceParameterPanelProps = {
  branch: WorkspaceBranch;
  models: WorkspaceModel[];
  onClose: () => void;
  onChangeParameters: (parameters: WorkspaceParameters) => void;
};

function parseNumber(value: string, fallback: number) {
  const nextValue = Number(value);

  return Number.isFinite(nextValue) ? nextValue : fallback;
}

function normalizeMaxTokensInput(value: string) {
  const digitsOnly = value.replace(/\D/g, '');

  if (digitsOnly.length === 0) {
    return '0';
  }

  return digitsOnly.replace(/^0+(?=\d)/, '');
}

export function WorkspaceParameterPanel({
  branch,
  models,
  onClose,
  onChangeParameters
}: WorkspaceParameterPanelProps) {
  const currentModel =
    models.find((model) => model.id === branch.modelId) ?? null;
  const [maxTokensInput, setMaxTokensInput] = useState(() =>
    String(branch.parameters.maxTokens)
  );
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeButtonRef.current?.focus();
  }, []);

  useEffect(() => {
    setMaxTokensInput(String(branch.parameters.maxTokens));
  }, [branch.parameters.maxTokens]);

  function restoreDefaults() {
    if (!currentModel) {
      return;
    }

    onChangeParameters({ ...currentModel.defaultParameters });
  }

  function handleMaxTokensChange(value: string) {
    const nextInput = normalizeMaxTokensInput(value);

    setMaxTokensInput(nextInput);
    onChangeParameters({
      ...branch.parameters,
      maxTokens: parseNumber(nextInput, 0)
    });
  }

  return (
    <aside className={styles.panel} aria-label="参数设置" role="dialog" aria-modal="true">
        <div className={styles.panelHeader}>
          <h2 className={styles.panelTitle}>参数设置</h2>
          <button
            ref={closeButtonRef}
            type="button"
            aria-label="关闭参数面板"
            className={styles.iconButton}
            onClick={onClose}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.topbarButtonIcon}>
              <path d="M6 6L18 18M18 6L6 18" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
            </svg>
          </button>
        </div>

        <div className={styles.panelBody}>
          <section className={styles.panelSection}>
            <h3 className={styles.sectionHeading}>上下文</h3>
            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="system-prompt">系统提示词</label>
              <textarea
                id="system-prompt"
                className={styles.textarea}
                value={branch.parameters.systemPrompt}
                onChange={(event) =>
                  onChangeParameters({
                    ...branch.parameters,
                    systemPrompt: event.target.value
                  })
                }
              />
            </div>
          </section>

          <section className={styles.panelSection}>
            <h3 className={styles.sectionHeading}>生成参数</h3>
            <div className={styles.metricRow}>
              <div className={styles.metricHeader}>
                <label className={styles.fieldLabel} htmlFor="temperature">随机性</label>
                <output className={styles.metricValue}>{branch.parameters.temperature.toFixed(1)}</output>
              </div>
              <input
                id="temperature"
                className={styles.range}
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={branch.parameters.temperature}
                onChange={(event) =>
                  onChangeParameters({
                    ...branch.parameters,
                    temperature: parseNumber(event.target.value, branch.parameters.temperature)
                  })
                }
              />
            </div>

            <div className={styles.metricRow}>
              <div className={styles.metricHeader}>
                <label className={styles.fieldLabel} htmlFor="top-p">Top P</label>
                <output className={styles.metricValue}>{branch.parameters.topP.toFixed(1)}</output>
              </div>
              <input
                id="top-p"
                className={styles.range}
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={branch.parameters.topP}
                onChange={(event) =>
                  onChangeParameters({
                    ...branch.parameters,
                    topP: parseNumber(event.target.value, branch.parameters.topP)
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.fieldLabel} htmlFor="max-tokens">最大 Token</label>
              <input
                id="max-tokens"
                className={styles.field}
                type="number"
                min="0"
                step="1"
                value={maxTokensInput}
                onChange={(event) => handleMaxTokensChange(event.target.value)}
              />
            </div>
          </section>
        </div>

        <div className={styles.panelFooter}>
          <button
            type="button"
            className={styles.outlineButton}
            onClick={restoreDefaults}
            disabled={!currentModel}
          >
            恢复默认
          </button>
          <button type="button" className={styles.primaryButton} onClick={onClose}>
            保存到当前会话
          </button>
        </div>
    </aside>
  );
}
