'use client';

import React from 'react';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceHistoryProps = {
  branches: WorkspaceBranch[];
  selectedBranchId: string;
  onSelectBranch: (branchId: string) => void;
};

function getBranchDepth(branch: WorkspaceBranch, branchMap: Map<string, WorkspaceBranch>) {
  let depth = 0;
  let currentParentId = branch.parentId;

  while (currentParentId) {
    const parent = branchMap.get(currentParentId);

    if (!parent) {
      break;
    }

    depth += 1;
    currentParentId = parent.parentId;
  }

  return depth;
}

export function WorkspaceHistory({
  branches,
  selectedBranchId,
  onSelectBranch
}: WorkspaceHistoryProps) {
  const branchMap = new Map(branches.map((branch) => [branch.id, branch]));

  return (
    <aside className={[styles.surface, styles.history].join(' ').trim()}>
      <div className={styles.historyHeader}>
        <div className={styles.eyebrow}>History</div>
        <h2 className={styles.historyTitle}>历史记录</h2>
        <p className={styles.historyCopy}>保留根会话与子分支关系，让模型切换与参数实验都可回溯。</p>
      </div>

      <div className={styles.historyList}>
        {branches.map((branch) => {
          const depth = getBranchDepth(branch, branchMap);
          const isSelected = branch.id === selectedBranchId;

          return (
            <button
              key={branch.id}
              type="button"
              aria-label={`查看会话 ${branch.title}`}
              data-depth={depth}
              className={[
                styles.historyButton,
                isSelected ? styles.historyButtonSelected : ''
              ].join(' ').trim()}
              style={{ marginLeft: `${depth * 18}px` }}
              onClick={() => onSelectBranch(branch.id)}
            >
              <span className={styles.historyButtonInner}>
                <span className={styles.historyMeta}>
                  {depth === 0 ? '根会话' : `分支 ${depth}`}
                </span>
                <span className={styles.historyItemTitle}>{branch.title}</span>
                <span className={styles.historyItemSummary}>{branch.summary}</span>
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
