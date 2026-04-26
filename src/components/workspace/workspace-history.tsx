'use client';

import React from 'react';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceHistoryProps = {
  branches: WorkspaceBranch[];
  selectedBranchId: string | null;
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

function formatUpdatedAt(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '时间未知';
  }

  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

function orderBranchesForTree(branches: WorkspaceBranch[]) {
  const branchMap = new Map(branches.map((branch) => [branch.id, branch]));
  const childMap = new Map<string | null, WorkspaceBranch[]>();

  for (const branch of branches) {
    const siblings = childMap.get(branch.parentId) ?? [];
    siblings.push(branch);
    childMap.set(branch.parentId, siblings);
  }

  for (const siblings of childMap.values()) {
    siblings.sort(
      (left, right) =>
        new Date(right.updatedAt || 0).getTime() - new Date(left.updatedAt || 0).getTime()
    );
  }

  const ordered: WorkspaceBranch[] = [];

  function visit(parentId: string | null) {
    for (const branch of childMap.get(parentId) ?? []) {
      ordered.push(branch);
      visit(branch.id);
    }
  }

  visit(null);

  for (const branch of branches) {
    if (!branchMap.has(branch.id) || ordered.some((item) => item.id === branch.id)) {
      continue;
    }

    ordered.push(branch);
  }

  return ordered;
}

export function WorkspaceHistory({
  branches,
  selectedBranchId,
  onSelectBranch
}: WorkspaceHistoryProps) {
  const branchMap = new Map(branches.map((branch) => [branch.id, branch]));
  const orderedBranches = orderBranchesForTree(branches);

  return (
    <aside className={[styles.surface, styles.history].join(' ').trim()}>
      <div className={styles.historyHeader}>
        <div className={styles.eyebrow}>History</div>
        <h2 className={styles.historyTitle}>历史记录</h2>
        <p className={styles.historyCopy}>保留根会话与子分支关系，让模型切换与参数实验都可回溯。</p>
      </div>

      <div className={styles.historyList}>
        {orderedBranches.length === 0 ? (
          <div className={styles.historyEmpty}>
            <div className={styles.historyItemTitle}>暂无历史会话</div>
            <p className={styles.historyItemSummary}>发送第一条 Prompt 后，这里会成为分支实验的导航树。</p>
          </div>
        ) : null}

        {orderedBranches.map((branch) => {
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
              style={{ '--branch-depth': depth } as React.CSSProperties}
              onClick={() => onSelectBranch(branch.id)}
            >
              <span className={styles.historyButtonInner}>
                <span className={styles.historyMetaRow}>
                  <span className={styles.historyMeta}>
                    {depth === 0 ? '根会话' : `分支 ${depth}`}
                  </span>
                  <span className={styles.historyTimestamp}>{formatUpdatedAt(branch.updatedAt)}</span>
                </span>
                <span className={styles.historyItemTitle}>{branch.title}</span>
                <span className={styles.historyItemSummary}>{branch.summary}</span>
                <span className={styles.historyFootnote}>
                  {branch.modelProviderName} · {branch.modelDisplayName}
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
