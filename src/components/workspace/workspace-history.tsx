'use client';

import React from 'react';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceHistoryProps = {
  branches: WorkspaceBranch[];
  selectedBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
  onCreateConversation: () => void;
};

function EmptyHistoryIcon() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={styles.emptyHistoryIcon}>
      <circle cx="24" cy="26" r="2.5" fill="currentColor" opacity="0.26" />
      <circle cx="98" cy="34" r="2.5" fill="currentColor" opacity="0.26" />
      <circle cx="18" cy="82" r="2.5" fill="currentColor" opacity="0.2" />
      <circle cx="84" cy="86" r="2.5" fill="currentColor" opacity="0.2" />
      <path
        d="M32 34C32 27.373 37.373 22 44 22H68C74.627 22 80 27.373 80 34V58C80 64.627 74.627 70 68 70H50L39 80.5C37.293 82.13 34.5 80.92 34.5 78.56V70.02C29.166 68.91 25 64.177 25 58.5V34Z"
        fill="url(#historyIconPrimary)"
      />
      <path
        d="M60 52H42C39.791 52 38 50.209 38 48C38 45.791 39.791 44 42 44H60C62.209 44 64 45.791 64 48C64 50.209 62.209 52 60 52Z"
        fill="#FFFFFF"
      />
      <path
        d="M69 64H42C39.791 64 38 62.209 38 60C38 57.791 39.791 56 42 56H69C71.209 56 73 57.791 73 60C73 62.209 71.209 64 69 64Z"
        fill="#FFFFFF"
      />
      <path
        d="M68 48H82C88.627 48 94 53.373 94 60V76C94 82.627 88.627 88 82 88H73.5V95.4C73.5 97.76 70.707 98.97 69 97.34L60 88H56"
        fill="url(#historyIconSecondary)"
        opacity="0.7"
      />
      <defs>
        <linearGradient id="historyIconPrimary" x1="25" x2="94" y1="22" y2="97">
          <stop stopColor="#DCEBFF" />
          <stop offset="1" stopColor="#B8D0FF" />
        </linearGradient>
        <linearGradient id="historyIconSecondary" x1="56" x2="94" y1="48" y2="97">
          <stop stopColor="#E7F0FF" />
          <stop offset="1" stopColor="#D4E4FF" />
        </linearGradient>
      </defs>
    </svg>
  );
}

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
  onSelectBranch,
  onCreateConversation
}: WorkspaceHistoryProps) {
  const branchMap = new Map(branches.map((branch) => [branch.id, branch]));
  const orderedBranches = orderBranchesForTree(branches);

  return (
    <aside className={[styles.surface, styles.history].join(' ').trim()}>
      <div className={styles.historyHeader}>
        <h2 className={styles.historyTitle}>历史记录</h2>
        <button
          type="button"
          className={styles.historyCreateButton}
          aria-label="开始新对话"
          onClick={onCreateConversation}
        >
          +
        </button>
      </div>

      <div className={styles.historyList}>
        {orderedBranches.length === 0 ? (
          <div className={styles.historyEmpty}>
            <EmptyHistoryIcon />
            <div className={styles.historyItemTitle}>暂无历史会话</div>
            <p className={styles.historyEmptyCopy}>开始新对话，历史记录将在这里显示</p>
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
