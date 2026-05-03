'use client';

import React, { useEffect, useState } from 'react';

import type {
  WorkspaceBranch,
  WorkspaceModel,
  WorkspaceParameters
} from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceParameterPanelProps = {
  branch: WorkspaceBranch;
  models: WorkspaceModel[];
  isDesktop: boolean;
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
  isDesktop,
  onClose,
  onChangeParameters
}: WorkspaceParameterPanelProps) {
  const currentModel =
    models.find((model) => model.id === branch.modelId) ?? null;
  const [maxTokensInput, setMaxTokensInput] = useState(() =>
    String(branch.parameters.maxTokens)
  );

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
    <>
      {!isDesktop ? <button className={styles.panelOverlay} aria-label="关闭参数面板遮罩" onClick={onClose} /> : null}
      <aside className={[styles.surface, styles.panel].join(' ').trim()} aria-label="参数设置">
        <div className={styles.panelHeader}>
          <div>
            <div className={styles.eyebrow}>Settings</div>
            <h2 className={styles.panelTitle}>参数设置</h2>
          </div>
          <button
            type="button"
            aria-label="关闭参数面板"
            className={styles.iconButton}
            onClick={onClose}
          >
            ×
          </button>
        </div>

        <div className={styles.panelSummary}>
          <div className={styles.panelSummaryLabel}>当前会话</div>
          <div className={styles.panelSummaryTitle}>{branch.title}</div>
          <div className={styles.panelSummaryMeta}>{branch.modelDisplayName}</div>
        </div>

        <div className={styles.panelSection}>
          <div className={styles.sectionHeading}>
            <div>
              <label className={styles.fieldLabel} htmlFor="system-prompt">
                系统提示词
              </label>
              <p className={styles.hint}>这里定义当前分支的角色、约束和回答风格，不会影响其他分支。</p>
            </div>
            <button
              type="button"
              className={styles.ghostButton}
              onClick={restoreDefaults}
              disabled={!currentModel}
            >
              恢复默认
            </button>
          </div>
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

        <div className={styles.panelSection}>
          <div className={styles.sectionHeading}>
            <div>
              <div className={styles.fieldLabel}>采样控制</div>
            </div>
          </div>
          <div className={styles.metricRow}>
            <div className={styles.metricHeader}>
              <span className={styles.fieldLabel}>温度</span>
              <span className={styles.metricValue}>{branch.parameters.temperature.toFixed(2)}</span>
            </div>
            <input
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
              <span className={styles.fieldLabel}>采样概率 (Top P)</span>
              <span className={styles.metricValue}>{branch.parameters.topP.toFixed(2)}</span>
            </div>
            <input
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
        </div>

        <div className={styles.panelSection}>
          <div className={styles.sectionHeading}>
            <div>
              <label className={styles.fieldLabel} htmlFor="max-tokens">
                输出限制
              </label>
              <p className={styles.hint}>控制单次回答的最大输出长度，适合按任务类型细调。</p>
            </div>
          </div>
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
      </aside>
    </>
  );
}
