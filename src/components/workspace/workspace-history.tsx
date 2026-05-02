'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceHistoryProps = {
  branches: WorkspaceBranch[];
  selectedBranchId: string | null;
  pendingBranchId: string | null;
  onSelectBranch: (branchId: string) => void;
  onCreateConversation: () => void;
  onTogglePin: (branchId: string) => Promise<void>;
  onRenameBranch: (branchId: string, title: string) => Promise<void>;
  onRequestDelete: (branchId: string) => void;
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

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.historyActionIcon}>
      <path
        d="M14.5 3.5L20.5 9.5L17 10.8L13.2 14.6L14.5 18.5L13 20L9.1 16.1L6 19.2L4.8 18L7.9 14.9L4 11L5.5 9.5L9.4 10.8L13.2 7L14.5 3.5Z"
        fill="currentColor"
      />
    </svg>
  );
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.historyActionIcon}>
      <path
        d="M5 7.5H19M9 7.5V5.5C9 4.95 9.45 4.5 10 4.5H14C14.55 4.5 15 4.95 15 5.5V7.5M8.5 10.5V17M12 10.5V17M15.5 10.5V17M6.5 7.5L7.3 18.2C7.38 19.23 8.24 20 9.27 20H14.73C15.76 20 16.62 19.23 16.7 18.2L17.5 7.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.historyActionIcon}>
      <circle cx="5.5" cy="12" r="1.6" fill="currentColor" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
      <circle cx="18.5" cy="12" r="1.6" fill="currentColor" />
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
  pendingBranchId,
  onSelectBranch,
  onCreateConversation,
  onTogglePin,
  onRenameBranch,
  onRequestDelete
}: WorkspaceHistoryProps) {
  const branchMap = useMemo(
    () => new Map(branches.map((branch) => [branch.id, branch])),
    [branches]
  );
  const pinnedBranches = useMemo(
    () => orderBranchesForTree(branches.filter((branch) => branch.isPinned)),
    [branches]
  );
  const regularBranches = useMemo(
    () => orderBranchesForTree(branches.filter((branch) => !branch.isPinned)),
    [branches]
  );
  const [menuBranchId, setMenuBranchId] = useState<string | null>(null);
  const [editingBranchId, setEditingBranchId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [renamingBranchId, setRenamingBranchId] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!menuBranchId) {
      return;
    }

    function handlePointerDown(event: MouseEvent) {
      if (!menuRef.current?.contains(event.target as Node)) {
        setMenuBranchId(null);
      }
    }

    document.addEventListener('mousedown', handlePointerDown);

    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [menuBranchId]);

  useEffect(() => {
    if (editingBranchId) {
      renameInputRef.current?.focus();
      renameInputRef.current?.select();
    }
  }, [editingBranchId]);

  async function commitRename(branch: WorkspaceBranch) {
    if (renamingBranchId === branch.id) {
      return;
    }

    const nextTitle = editingTitle.trim();

    if (nextTitle.length === 0 || nextTitle === branch.title) {
      setEditingBranchId(null);
      setEditingTitle('');
      return;
    }

    try {
      setRenamingBranchId(branch.id);
      await onRenameBranch(branch.id, nextTitle);
      setEditingBranchId(null);
      setEditingTitle('');
    } catch {
      // Keep the input open so the user can retry or adjust the title.
    } finally {
      setRenamingBranchId(null);
    }
  }

  function renderHistoryBranch(branch: WorkspaceBranch) {
    const depth = getBranchDepth(branch, branchMap);
    const isSelected = branch.id === selectedBranchId;
    const isEditing = branch.id === editingBranchId;
    const isBusy = pendingBranchId === branch.id || renamingBranchId === branch.id;
    const isMenuOpen = menuBranchId === branch.id;

    return (
      <div
        key={branch.id}
        data-depth={depth}
        className={[
          styles.historyRow,
          isSelected ? styles.historyRowSelected : '',
          branch.isPinned ? styles.historyRowPinned : '',
          isMenuOpen ? styles.historyRowMenuOpen : ''
        ].join(' ').trim()}
        style={{ '--branch-depth': depth } as React.CSSProperties}
      >
        <button
          type="button"
          className={[styles.historyActionButton, styles.historyPinButton].join(' ').trim()}
          aria-label={branch.isPinned ? `取消置顶会话 ${branch.title}` : `置顶会话 ${branch.title}`}
          disabled={isBusy}
          onClick={(event) => {
            event.stopPropagation();
            void onTogglePin(branch.id);
          }}
        >
          <PinIcon />
        </button>

        <div className={styles.historyContentColumn}>
          <div className={styles.historyMetaRow}>
            <span className={styles.historyMeta}>{depth === 0 ? '根会话' : `分支 ${depth}`}</span>
            <span className={styles.historyTimestamp}>{formatUpdatedAt(branch.updatedAt)}</span>
          </div>

          {isEditing ? (
            <input
              ref={renameInputRef}
              type="text"
              className={styles.historyRenameInput}
              aria-label={`重命名会话 ${branch.title}`}
              value={editingTitle}
              disabled={renamingBranchId === branch.id}
              onChange={(event) => setEditingTitle(event.target.value)}
              onBlur={() => void commitRename(branch)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') {
                  event.preventDefault();
                  setEditingBranchId(null);
                  setEditingTitle('');
                  return;
                }

                if (event.key === 'Enter') {
                  event.preventDefault();
                  void commitRename(branch);
                }
              }}
            />
          ) : (
            <button
              type="button"
              aria-label={`查看会话 ${branch.title}`}
              data-depth={depth}
              className={styles.historyButton}
              onClick={() => onSelectBranch(branch.id)}
            >
              <span className={styles.historyButtonInner}>
                <span className={styles.historyItemTitle}>{branch.title}</span>
                <span className={styles.historyItemSummary}>{branch.summary}</span>
                <span className={styles.historyFootnote}>
                  {branch.modelProviderName} · {branch.modelDisplayName}
                </span>
              </span>
            </button>
          )}
        </div>

        <div ref={isMenuOpen ? menuRef : null} className={styles.historyActions}>
          <button
            type="button"
            className={[styles.historyActionButton, styles.historyTrashButton].join(' ').trim()}
            aria-label={`删除会话 ${branch.title}`}
            disabled={isBusy}
            onClick={(event) => {
              event.stopPropagation();
              setMenuBranchId(null);
              onRequestDelete(branch.id);
            }}
          >
            <TrashIcon />
          </button>

          <div className={styles.historyMenuWrap}>
            <button
              type="button"
              className={[styles.historyActionButton, styles.historyMenuButton].join(' ').trim()}
              aria-label={`更多操作 ${branch.title}`}
              disabled={isBusy}
              onClick={(event) => {
                event.stopPropagation();
                setMenuBranchId((current) => (current === branch.id ? null : branch.id));
              }}
            >
              <MoreIcon />
            </button>

            {isMenuOpen ? (
              <div className={styles.historyMenu} role="menu" aria-label={`会话操作 ${branch.title}`}>
                <button
                  type="button"
                  role="menuitem"
                  className={styles.historyMenuItem}
                  onClick={() => {
                    setEditingBranchId(branch.id);
                    setEditingTitle(branch.title);
                    setMenuBranchId(null);
                  }}
                >
                  重命名
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={styles.historyMenuItem}
                  onClick={() => {
                    setMenuBranchId(null);
                    void onTogglePin(branch.id);
                  }}
                >
                  {branch.isPinned ? '取消置顶' : '置顶会话'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className={[styles.historyMenuItem, styles.historyMenuItemDanger].join(' ').trim()}
                  onClick={() => {
                    setMenuBranchId(null);
                    onRequestDelete(branch.id);
                  }}
                >
                  删除
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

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
        {branches.length === 0 ? (
          <div className={styles.historyEmpty}>
            <EmptyHistoryIcon />
            <div className={styles.historyItemTitle}>暂无历史会话</div>
            <p className={styles.historyEmptyCopy}>开始新对话，历史记录将在这里显示</p>
          </div>
        ) : (
          <>
            {pinnedBranches.length > 0 ? (
              <section className={styles.historySection} aria-label="置顶会话">
                <div className={styles.historySectionTitle}>置顶会话</div>
                <div className={styles.historySectionList}>
                  {pinnedBranches.map((branch) => renderHistoryBranch(branch))}
                </div>
              </section>
            ) : null}

            {regularBranches.length > 0 ? (
              <section className={styles.historySection} aria-label="普通会话">
                {pinnedBranches.length > 0 ? (
                  <div className={styles.historySectionTitle}>普通会话</div>
                ) : null}
                <div className={styles.historySectionList}>
                  {regularBranches.map((branch) => renderHistoryBranch(branch))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </aside>
  );
}
