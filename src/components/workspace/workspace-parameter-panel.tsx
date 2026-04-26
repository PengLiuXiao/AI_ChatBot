'use client';

import React from 'react';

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
  onSelectModel: (modelId: string) => void;
};

function parseNumber(value: string, fallback: number) {
  const nextValue = Number(value);

  return Number.isFinite(nextValue) ? nextValue : fallback;
}

export function WorkspaceParameterPanel({
  branch,
  models,
  isDesktop,
  onClose,
  onChangeParameters,
  onSelectModel
}: WorkspaceParameterPanelProps) {
  return (
    <>
      {!isDesktop ? <button className={styles.panelOverlay} aria-label="关闭参数面板遮罩" onClick={onClose} /> : null}
      <aside className={[styles.surface, styles.panel].join(' ').trim()} aria-label="参数设置">
        <div className={styles.panelHeader}>
          <div>
            <div className={styles.eyebrow}>Settings</div>
            <h2 className={styles.panelTitle}>参数设置</h2>
            <p className={styles.panelCopy}>模型切换会派生新分支；当前分支的提示词和采样参数会独立保存。</p>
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

        <div className={styles.fieldGroup}>
          <div className={styles.fieldLabel}>模型选择</div>
          <div className={styles.modelGrid}>
            {models.map((model) => {
              const isActive = model.id === branch.modelId;

              return (
                <button
                  key={model.id}
                  type="button"
                  className={[
                    styles.modelButton,
                    isActive ? styles.modelButtonActive : ''
                  ].join(' ').trim()}
                  onClick={() => onSelectModel(model.id)}
                >
                  <strong>{model.displayName}</strong>
                  <div className={styles.metaText}>{model.providerName} · {model.description}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel} htmlFor="system-prompt">
            系统提示词
          </label>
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

        <div className={styles.fieldGroup}>
          <label className={styles.fieldLabel} htmlFor="max-tokens">
            Max Tokens
          </label>
          <input
            id="max-tokens"
            className={styles.field}
            type="number"
            min="1"
            step="1"
            value={branch.parameters.maxTokens}
            onChange={(event) =>
              onChangeParameters({
                ...branch.parameters,
                maxTokens: parseNumber(event.target.value, branch.parameters.maxTokens)
              })
            }
          />
        </div>
      </aside>
    </>
  );
}
