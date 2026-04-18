'use client';

import React from 'react';

import type { StudioBranch } from './workspace-types';
import styles from './thread-map.module.css';

type ThreadMapProps = {
  branches: StudioBranch[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
};

export function ThreadMap({
  branches,
  selectedBranchId,
  onSelectBranch
}: ThreadMapProps) {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.eyebrow}>分支导航</div>
        <div className={styles.heading}>分支栈</div>
        <div className={styles.help}>从稳定分支出发，对模型、提示词和消息上下文做可回溯比较。</div>
      </div>
      <ul className={styles.list}>
        {branches.map((branch) => {
          const isSelected = branch.id === selectedBranchId;

          return (
            <li key={branch.id}>
              <button
                type="button"
                aria-label={`查看分支 ${branch.title}`}
                aria-pressed={isSelected}
                className={[
                  styles.itemButton,
                  isSelected ? styles.itemButtonSelected : ''
                ].join(' ').trim()}
                onClick={() => onSelectBranch(branch.id)}
              >
                <span className={styles.badge}>{branch.badge}</span>
                <span className={styles.itemTitle}>{branch.title}</span>
                <span className={styles.itemSummary}>{branch.summary}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
