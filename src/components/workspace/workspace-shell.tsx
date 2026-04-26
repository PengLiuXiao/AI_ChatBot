'use client';

import { useRouter } from 'next/navigation';
import React, { startTransition, useEffect, useMemo, useRef, useState } from 'react';

import type { SessionUser } from '@/lib/auth/current-user';

import {
  buildDerivedBranch,
  fetchJson,
  hasApiErrorCode,
  loadWorkspaceData,
  type MessageRouteResponse
} from './workspace-client';
import { WorkspaceChatView } from './workspace-chat-view';
import { WorkspaceComposer } from './workspace-composer';
import { WorkspaceHistory } from './workspace-history';
import { WorkspaceParameterPanel } from './workspace-parameter-panel';
import type {
  WorkspaceBranch,
  WorkspaceModel,
  WorkspaceParameters
} from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceShellProps = {
  currentUser: SessionUser;
};

export function WorkspaceShell({ currentUser }: WorkspaceShellProps) {
  const router = useRouter();
  const [models, setModels] = useState<WorkspaceModel[]>([]);
  const [branches, setBranches] = useState<WorkspaceBranch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [composerValue, setComposerValue] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(1600);
  const refreshRequestIdRef = useRef(0);
  const selectedBranchIdRef = useRef<string | null>(null);

  useEffect(() => {
    selectedBranchIdRef.current = selectedBranchId;
  }, [selectedBranchId]);

  useEffect(() => {
    function updateViewportWidth() {
      setViewportWidth(window.innerWidth);
    }

    updateViewportWidth();
    window.addEventListener('resize', updateViewportWidth);

    return () => window.removeEventListener('resize', updateViewportWidth);
  }, []);

  useEffect(() => {
    setComposerValue('');
  }, [selectedBranchId]);

  useEffect(() => {
    async function refreshWorkspace(preferredSelectedBranchId = selectedBranchIdRef.current) {
      const requestId = refreshRequestIdRef.current + 1;
      refreshRequestIdRef.current = requestId;

      try {
        setIsLoading(true);

        const nextState = await loadWorkspaceData(preferredSelectedBranchId);

        if (requestId !== refreshRequestIdRef.current) {
          return;
        }

        startTransition(() => {
          setModels(nextState.models);
          setBranches(nextState.branches);
          setSelectedBranchId(nextState.selectedBranchId);
          setErrorMessage(null);
        });
      } catch (error) {
        if (requestId !== refreshRequestIdRef.current) {
          return;
        }

        if (hasApiErrorCode(error, 'UNAUTHORIZED')) {
          router.replace('/login');
          return;
        }

        setErrorMessage('工作区数据加载失败，请稍后重试。');
      } finally {
        if (requestId === refreshRequestIdRef.current) {
          setIsLoading(false);
        }
      }
    }

    void refreshWorkspace();

    function handleFocus() {
      void refreshWorkspace(selectedBranchIdRef.current);
    }

    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, [router]);

  const selectedBranch =
    branches.find((branch) => branch.id === selectedBranchId) ?? null;
  const isDesktop = viewportWidth > 1100;
  const orderedBranches = useMemo(
    () =>
      [...branches].sort(
        (left, right) =>
          new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
      ),
    [branches]
  );

  function handleParametersChange(nextParameters: WorkspaceParameters) {
    if (!selectedBranchId) {
      return;
    }

    setBranches((currentBranches) =>
      currentBranches.map((branch) =>
        branch.id === selectedBranchId
          ? {
              ...branch,
              parameters: nextParameters
            }
          : branch
      )
    );
  }

  async function handleSelectModel(modelId: string) {
    if (!selectedBranch || selectedBranch.modelId === modelId) {
      return;
    }

    const existingBranch = branches.find(
      (branch) => branch.parentId === selectedBranch.id && branch.modelId === modelId
    );

    if (existingBranch) {
      setSelectedBranchId(existingBranch.id);
      return;
    }

    const model = models.find((item) => item.id === modelId);

    if (!model) {
      return;
    }

    try {
      setErrorMessage(null);

      const response = await fetchJson<{
        conversation: {
          id: string;
          title: string;
          userId: string;
          modelId: string;
          sourceConversationId: string | null;
          updatedAt?: string;
        };
        messages: {
          id: string;
          role: 'system' | 'user' | 'assistant';
          content: string;
        }[];
      }>(`/api/conversations/${selectedBranch.id}/branch`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          newModelId: modelId
        })
      });

      const derivedBranch = buildDerivedBranch(response, selectedBranch, model);

      setBranches((currentBranches) => [derivedBranch, ...currentBranches]);
      setSelectedBranchId(derivedBranch.id);
    } catch (error) {
      setErrorMessage(
        hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
          ? '目标模型当前不可用，请先补充环境变量配置。'
          : '模型切换失败，请稍后重试。'
      );
    }
  }

  async function handleSendMessage() {
    if (!selectedBranch || composerValue.trim().length === 0) {
      return;
    }

    try {
      setIsSending(true);
      setErrorMessage(null);

      const response = await fetchJson<MessageRouteResponse>(
        `/api/conversations/${selectedBranch.id}/messages`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            content: composerValue.trim(),
            parameters: selectedBranch.parameters
          })
        }
      );

      setBranches((currentBranches) =>
        currentBranches.map((branch) => {
          if (branch.id !== selectedBranch.id) {
            return branch;
          }

          const nextMessages = [
            ...branch.messages,
            response.userMessage,
            response.assistantMessage
          ];

          return {
            ...branch,
            messages: nextMessages,
            summary: response.assistantMessage.content.slice(0, 72),
            updatedAt: new Date().toISOString()
          };
        })
      );
      setComposerValue('');
    } catch (error) {
      setErrorMessage(
        hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
          ? '当前模型未配置，请切换到已配置模型或补充环境变量。'
          : '发送失败，请稍后重试。'
      );
    } finally {
      setIsSending(false);
    }
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', {
      method: 'POST'
    });
    router.push('/login');
    router.refresh();
  }

  const statusTitle = selectedBranch?.title ?? (isLoading ? '加载中...' : '暂无会话');

  return (
    <main className={styles.page}>
      <div className={styles.layout}>
        <header className={styles.topbar}>
          <div className={styles.brand}>
            <h1 className={styles.brandTitle}>大模型体验平台</h1>
            <p className={styles.brandCopy}>在同一个工作台里比较模型、分支与提示词调优结果。</p>
          </div>
          <div className={styles.topbarActions}>
            <button
              type="button"
              className={styles.outlineButton}
              onClick={() => setIsPanelOpen(true)}
            >
              参数
            </button>
            <button type="button" className={styles.outlineButton} onClick={handleLogout}>
              退出登录
            </button>
            <div className={styles.avatar} aria-label="当前用户">
              {currentUser.email.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        {!selectedBranch ? (
          <section className={[styles.surface, styles.empty].join(' ').trim()}>
            <div>
              <h2 className={styles.emptyTitle}>
                {isLoading ? '正在加载工作台...' : '暂无可用会话'}
              </h2>
              <p className={styles.emptyCopy}>
                {errorMessage ??
                  (models.length === 0
                    ? '当前环境还没有可用模型，请先完成模型环境变量配置。'
                    : '当前账号还没有历史会话，请先创建第一条对话。')}
              </p>
            </div>
          </section>
        ) : (
          <section
            className={[
              styles.main,
              isPanelOpen && isDesktop ? styles.mainPanelOpen : ''
            ].join(' ').trim()}
          >
            <WorkspaceHistory
              branches={orderedBranches}
              selectedBranchId={selectedBranch.id}
              onSelectBranch={setSelectedBranchId}
            />

            <section className={[styles.surface, styles.workspace].join(' ').trim()}>
              <div className={styles.conversationHeader}>
                <div>
                  <div className={styles.eyebrow}>Current Branch</div>
                  <h2 className={styles.conversationTitle}>{statusTitle}</h2>
                  <p className={styles.conversationSummary}>{selectedBranch.summary}</p>
                </div>
                <div className={styles.conversationBadge}>
                  {selectedBranch.modelProviderName} · {selectedBranch.modelDisplayName}
                </div>
              </div>

              <WorkspaceChatView branch={selectedBranch} />

              <WorkspaceComposer
                value={composerValue}
                isSending={isSending}
                errorMessage={errorMessage}
                onChange={setComposerValue}
                onSend={handleSendMessage}
              />
            </section>

            {isPanelOpen ? (
              <WorkspaceParameterPanel
                branch={selectedBranch}
                models={models}
                isDesktop={isDesktop}
                onClose={() => setIsPanelOpen(false)}
                onChangeParameters={handleParametersChange}
                onSelectModel={handleSelectModel}
              />
            ) : null}
          </section>
        )}
      </div>
    </main>
  );
}
