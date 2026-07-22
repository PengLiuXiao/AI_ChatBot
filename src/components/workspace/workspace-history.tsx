'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceHistoryProps = {
  branches: WorkspaceBranch[];
  selectedBranchId: string | null;
  pendingBranchId: string | null;
  isOpen: boolean;
  isInteractive: boolean;
  onSelectBranch: (branchId: string) => void;
  onCreateConversation: () => void;
  onTogglePin: (branchId: string) => Promise<void>;
  onRenameBranch: (branchId: string, title: string) => Promise<void>;
  onRequestDelete: (branchId: string) => void;
};

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.historyCreateIcon}>
      <path d="M12 5V19M5 12H19" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
    </svg>
  );
}

function MoreIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.historyActionIcon}>
      <circle cx="5" cy="12" r="1.5" fill="currentColor" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" />
      <circle cx="19" cy="12" r="1.5" fill="currentColor" />
    </svg>
  );
}

function BranchIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.branchIcon}>
      <path d="M6 3V8A4 4 0 0 0 10 12H18" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
      <path d="M15 9L18 12L15 15M6 8V21" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
    </svg>
  );
}

function BranchSourceTooltip({ sourceTitle }: { sourceTitle: string | null }) {
  const tooltipId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLSpanElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const availableSourceTitle = sourceTitle?.trim() || null;
  const tooltipText = availableSourceTitle
    ? `分叉自：${availableSourceTitle}`
    : '源会话不可用';
  const accessibleLabel = availableSourceTitle
    ? `此会话分叉自 ${availableSourceTitle}`
    : '源会话不可用';

  useEffect(() => {
    if (!isVisible) {
      return;
    }

    function placeTooltip() {
      const trigger = triggerRef.current;
      const tooltip = tooltipRef.current;

      if (!trigger || !tooltip) {
        return;
      }

      const triggerRect = trigger.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const historyRect = trigger.closest('aside')?.getBoundingClientRect();
      const leftBoundary = (historyRect?.left ?? 0) + 8;
      const rightBoundary = (historyRect?.right ?? window.innerWidth) - tooltipRect.width - 8;
      const centeredLeft = triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2;
      const above = triggerRect.top - tooltipRect.height - 8;
      const minimumTop = (historyRect?.top ?? 0) + 8;

      setPosition({
        left: Math.max(leftBoundary, Math.min(centeredLeft, rightBoundary)),
        top: above >= minimumTop ? above : triggerRect.bottom + 8
      });
    }

    const animationFrame = window.requestAnimationFrame(placeTooltip);
    window.addEventListener('resize', placeTooltip);
    window.addEventListener('scroll', placeTooltip, true);

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('resize', placeTooltip);
      window.removeEventListener('scroll', placeTooltip, true);
    };
  }, [isVisible]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={styles.branchTrigger}
        aria-label={accessibleLabel}
        aria-describedby={isVisible ? tooltipId : undefined}
        onClick={(event) => event.stopPropagation()}
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        onFocus={() => setIsVisible(true)}
        onBlur={() => setIsVisible(false)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setIsVisible(false);
            event.currentTarget.blur();
          }
        }}
      >
        <BranchIcon />
      </button>
      {isVisible
        ? createPortal(
            <span
              ref={tooltipRef}
              id={tooltipId}
              role="tooltip"
              className={styles.branchTooltip}
              style={{ left: position.left, top: position.top }}
            >
              {tooltipText}
            </span>,
            document.body
          )
        : null}
    </>
  );
}

function formatUpdatedAt(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return '时间未知';
  }

  const elapsed = Date.now() - date.getTime();

  if (elapsed >= 0 && elapsed < 60_000) {
    return '刚刚';
  }

  if (elapsed >= 0 && elapsed < 60 * 60_000) {
    return `${Math.max(1, Math.floor(elapsed / 60_000))} 分钟前`;
  }

  return new Intl.DateTimeFormat('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date);
}

function orderByUpdatedAt(branches: WorkspaceBranch[]) {
  return [...branches].sort(
    (left, right) =>
      new Date(right.updatedAt || 0).getTime() - new Date(left.updatedAt || 0).getTime()
  );
}

export function WorkspaceHistory({
  branches,
  selectedBranchId,
  pendingBranchId,
  isOpen,
  isInteractive,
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
    () => orderByUpdatedAt(branches.filter((branch) => branch.isPinned)),
    [branches]
  );
  const recentBranches = useMemo(
    () => orderByUpdatedAt(branches.filter((branch) => !branch.isPinned)),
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

    if (!nextTitle || nextTitle === branch.title) {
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
      // Leave the input open so the user can retry.
    } finally {
      setRenamingBranchId(null);
    }
  }

  function selectBranch(branchId: string) {
    setMenuBranchId(null);
    onSelectBranch(branchId);
  }

  function renderHistoryBranch(branch: WorkspaceBranch) {
    const isSelected = branch.id === selectedBranchId;
    const isEditing = branch.id === editingBranchId;
    const isBusy = pendingBranchId === branch.id || renamingBranchId === branch.id;
    const isMenuOpen = menuBranchId === branch.id;
    const sourceTitle = branch.parentId
      ? branchMap.get(branch.parentId)?.title ?? branch.sourceConversationTitle
      : null;

    return (
      <article
        key={branch.id}
        className={[
          styles.historyRow,
          isSelected ? styles.historyRowSelected : '',
          isMenuOpen ? styles.historyRowMenuOpen : ''
        ].join(' ').trim()}
      >
        <div className={styles.historyContentColumn}>
          <div className={styles.historyTitleRow}>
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
                  } else if (event.key === 'Enter') {
                    event.preventDefault();
                    void commitRename(branch);
                  }
                }}
              />
            ) : (
              <button
                type="button"
                aria-label={`查看会话 ${branch.title}`}
                aria-current={isSelected ? 'true' : undefined}
                className={styles.historyTitleButton}
                onClick={() => selectBranch(branch.id)}
              >
                <span className={styles.historyItemTitle}>{branch.title}</span>
              </button>
            )}
            {branch.parentId ? <BranchSourceTooltip sourceTitle={sourceTitle} /> : null}
          </div>
          <button
            type="button"
            className={styles.historyMetaButton}
            aria-label={`查看会话 ${branch.title}，${branch.modelDisplayName}，${formatUpdatedAt(branch.updatedAt)}`}
            onClick={() => selectBranch(branch.id)}
          >
            <span>{branch.modelDisplayName}</span>
            <span aria-hidden="true">·</span>
            <span>{formatUpdatedAt(branch.updatedAt)}</span>
          </button>
        </div>

        <div ref={isMenuOpen ? menuRef : null} className={styles.historyActions}>
          <button
            type="button"
            className={styles.historyMenuButton}
            aria-label={`${branch.title}的会话操作`}
            aria-expanded={isMenuOpen}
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
                {branch.isPinned ? '取消置顶' : '置顶'}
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
      </article>
    );
  }

  return (
    <aside
      id="conversation-history"
      aria-label="会话历史"
      aria-hidden={!isInteractive}
      inert={!isInteractive ? true : undefined}
      className={[styles.history, isOpen ? styles.historyOpen : ''].join(' ').trim()}
    >
      <div className={styles.historyHeader}>
        <button
          type="button"
          className={styles.historyCreateButton}
          onClick={onCreateConversation}
        >
          <PlusIcon />
          <span>新建会话</span>
        </button>
      </div>

      <div className={styles.historyList}>
        {branches.length === 0 ? (
          <div className={styles.historyEmpty}>
            <div className={styles.historyItemTitle}>暂无历史会话</div>
            <p className={styles.historyEmptyCopy}>开始新对话，历史记录将在这里显示</p>
          </div>
        ) : (
          <>
            {pinnedBranches.length > 0 ? (
              <section className={styles.historySection} aria-label="置顶会话">
                <div className={styles.historySectionTitle}>置顶</div>
                <div className={styles.historySectionList}>
                  {pinnedBranches.map(renderHistoryBranch)}
                </div>
              </section>
            ) : null}
            {recentBranches.length > 0 ? (
              <section className={styles.historySection} aria-label="最近会话">
                <div className={styles.historySectionTitle}>最近</div>
                <div className={styles.historySectionList}>
                  {recentBranches.map(renderHistoryBranch)}
                </div>
              </section>
            ) : null}
          </>
        )}
      </div>
    </aside>
  );
}
