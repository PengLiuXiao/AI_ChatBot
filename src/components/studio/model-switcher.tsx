'use client';

import React from 'react';

import type { StudioModel } from './workspace-types';
import styles from './model-switcher.module.css';

type ModelSwitcherProps = {
  models: StudioModel[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
};

export function ModelSwitcher({
  models,
  selectedModelId,
  onSelectModel
}: ModelSwitcherProps) {
  return (
    <div className={styles.container}>
      <div className={styles.label}>对比模型</div>
      <div className={styles.buttonRow}>
        {models.map((model) => {
          const isSelected = model.id === selectedModelId;

          return (
            <button
              key={model.id}
              type="button"
              aria-label={`切换到 ${model.providerName} ${model.displayName}`}
              aria-pressed={isSelected}
              className={[styles.button, isSelected ? styles.buttonActive : ''].join(' ').trim()}
              onClick={() => onSelectModel(model.id)}
            >
              <span className={styles.provider}>{model.providerName}</span>
              <span className={styles.name}>{model.displayName}</span>
              <span className={styles.description}>{model.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
