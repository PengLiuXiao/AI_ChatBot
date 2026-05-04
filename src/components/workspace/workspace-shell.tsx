'use client';

import { useRouter } from 'next/navigation';
import React, { startTransition, useEffect, useMemo, useRef, useState } from 'react';

import type { SessionUser } from '@/lib/auth/current-user';
import {
  buildDerivedBranch,
  fetchJson,
  hasApiErrorCode,
  loadWorkspaceData,
  streamConversationMessage
} from '@/modules/workspace/client';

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

type DeleteConversationResponse = {
  deletedIds: string[];
  deletedCount: number;
};

function createTemporaryMessageId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function getSendErrorMessage(error: unknown) {
  return hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
    ? '当前模型未配置，请切换到已配置模型或补充环境变量。'
    : hasApiErrorCode(error, 'INVALID_INPUT')
      ? '请先输入你的问题，再开始第一条对话。'
      : hasApiErrorCode(error, 'MODEL_TIMEOUT')
        ? '模型响应超时，请稍后重试。'
        : '发送失败，请稍后重试。';
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.topbarButtonIcon}>
      <path
        d="M10.4 3.3H13.6L14.2 5.58C14.72 5.76 15.22 5.97 15.7 6.22L17.82 5.26L20.08 7.52L19.12 9.64C19.37 10.12 19.58 10.62 19.76 11.14L22.04 11.74V14.94L19.76 15.54C19.58 16.06 19.37 16.56 19.12 17.04L20.08 19.16L17.82 21.42L15.7 20.46C15.22 20.71 14.72 20.92 14.2 21.1L13.6 23.38H10.4L9.8 21.1C9.28 20.92 8.78 20.71 8.3 20.46L6.18 21.42L3.92 19.16L4.88 17.04C4.63 16.56 4.42 16.06 4.24 15.54L1.96 14.94V11.74L4.24 11.14C4.42 10.62 4.63 10.12 4.88 9.64L3.92 7.52L6.18 5.26L8.3 6.22C8.78 5.97 9.28 5.76 9.8 5.58L10.4 3.3Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.7"
      />
      <circle cx="12" cy="13.34" r="3.1" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

function ModelCubeIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.modelTriggerIcon}>
      <path
        d="M12 3L19.5 7.2V16.8L12 21L4.5 16.8V7.2L12 3Z"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
      <path
        d="M12 3V12M19.5 7.2L12 12L4.5 7.2"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function EmptyConversationIcon() {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" className={styles.emptyConversationIcon}>
      <circle cx="60" cy="60" r="58" fill="none" stroke="currentColor" opacity="0.1" />
      <circle cx="60" cy="60" r="33" fill="url(#emptyConversationBg)" />
      <path
        d="M44 53.5C44 46.596 49.596 41 56.5 41H63.5C70.404 41 76 46.596 76 53.5V61.9C76 68.804 70.404 74.4 63.5 74.4H56L49 81C47.606 82.314 45.4 81.326 45.4 79.39V73.34C41.466 71.9 38.6 68.118 38.6 63.7V53.5C38.6 46.596 44.196 41 51.1 41H56.5"
        fill="#DDE9FF"
      />
      <circle cx="52" cy="58" r="3.2" fill="#94B2F5" />
      <circle cx="60" cy="58" r="3.2" fill="#94B2F5" />
      <circle cx="68" cy="58" r="3.2" fill="#94B2F5" />
      <defs>
        <radialGradient id="emptyConversationBg" cx="0" cy="0" r="1" gradientTransform="translate(60 54) rotate(90) scale(39)">
          <stop stopColor="#F6F9FF" />
          <stop offset="1" stopColor="#EEF4FF" />
        </radialGradient>
      </defs>
    </svg>
  );
}

export function WorkspaceShell({ currentUser }: WorkspaceShellProps) {
  const router = useRouter();
  const [models, setModels] = useState<WorkspaceModel[]>([]);
  const [branches, setBranches] = useState<WorkspaceBranch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [composerValue, setComposerValue] = useState('');
  const [draftModelId, setDraftModelId] = useState<string | null>(null);
  const [draftParameters, setDraftParameters] = useState<WorkspaceParameters | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isModelPickerOpen, setIsModelPickerOpen] = useState(false);
  const [pendingHistoryActionId, setPendingHistoryActionId] = useState<string | null>(null);
  const [deleteTargetBranchId, setDeleteTargetBranchId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [viewportWidth, setViewportWidth] = useState<number>(1600);
  const refreshRequestIdRef = useRef(0);
  const selectedBranchIdRef = useRef<string | null>(null);
  const composerBranchIdRef = useRef<string | null>(null);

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
    if (
      composerBranchIdRef.current &&
      composerBranchIdRef.current !== selectedBranchId
    ) {
      setComposerValue('');
    }

    composerBranchIdRef.current = selectedBranchId;
  }, [selectedBranchId]);

  useEffect(() => {
    if (selectedBranchId || models.length === 0) {
      return;
    }

    const matchedModel =
      models.find((model) => model.id === draftModelId) ?? models[0];

    if (!matchedModel) {
      return;
    }

    if (draftModelId !== matchedModel.id) {
      setDraftModelId(matchedModel.id);
    }

    if (!draftParameters) {
      setDraftParameters({ ...matchedModel.defaultParameters });
    }
  }, [draftModelId, draftParameters, models, selectedBranchId]);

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
          if (nextState.selectedBranchId) {
            setDraftModelId(null);
            setDraftParameters(null);
          }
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
  const draftModel = models.find((model) => model.id === draftModelId) ?? models[0] ?? null;
  const effectiveDraftParameters =
    draftParameters ?? (draftModel ? { ...draftModel.defaultParameters } : null);
  const draftBranch =
    draftModel && effectiveDraftParameters
      ? {
          id: '__draft__',
          title: '第一条对话',
          summary: '先选模型、写下你的问题，然后开始第一条实验对话。',
          parentId: null,
          modelId: draftModel.id,
          isPinned: false,
          modelProviderName: draftModel.providerName,
          modelDisplayName: draftModel.displayName,
          messages: [],
          parameters: effectiveDraftParameters,
          updatedAt: new Date(0).toISOString()
        }
      : null;
  const activePanelBranch = selectedBranch ?? draftBranch;
  const deleteTargetBranch =
    branches.find((branch) => branch.id === deleteTargetBranchId) ?? null;
  const isDesktop = viewportWidth > 1100;

  const currentDraftState = useMemo(
    () =>
      selectedBranch
        ? {
            modelId: selectedBranch.modelId,
            parameters: { ...selectedBranch.parameters }
          }
        : null,
    [selectedBranch]
  );

  function handleParametersChange(nextParameters: WorkspaceParameters) {
    if (!selectedBranchId) {
      setDraftParameters(nextParameters);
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

  async function handleTogglePin(branchId: string) {
    const targetBranch = branches.find((branch) => branch.id === branchId);

    if (!targetBranch) {
      return;
    }

    try {
      setPendingHistoryActionId(branchId);
      setErrorMessage(null);

      const response = await fetchJson<{
        id: string;
        title: string;
        isPinned: boolean;
        updatedAt: string;
      }>(`/api/conversations/${branchId}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          isPinned: !targetBranch.isPinned
        })
      });

      setBranches((currentBranches) =>
        currentBranches.map((branch) =>
          branch.id === branchId
            ? {
                ...branch,
                isPinned: response.isPinned,
                updatedAt: response.updatedAt ?? branch.updatedAt
              }
            : branch
        )
      );
    } catch (error) {
      setErrorMessage('置顶状态更新失败，请稍后重试。');
      throw error;
    } finally {
      setPendingHistoryActionId(null);
    }
  }

  async function handleRenameBranch(branchId: string, title: string) {
    try {
      setPendingHistoryActionId(branchId);
      setErrorMessage(null);

      const response = await fetchJson<{
        id: string;
        title: string;
        isPinned: boolean;
        updatedAt: string;
      }>(`/api/conversations/${branchId}`, {
        method: 'PATCH',
        headers: {
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          title
        })
      });

      setBranches((currentBranches) =>
        currentBranches.map((branch) =>
          branch.id === branchId
            ? {
                ...branch,
                title: response.title,
                isPinned: response.isPinned,
                updatedAt: response.updatedAt ?? branch.updatedAt
              }
            : branch
        )
      );
    } catch (error) {
      setErrorMessage('会话重命名失败，请稍后重试。');
      throw error;
    } finally {
      setPendingHistoryActionId(null);
    }
  }

  function handleRequestDelete(branchId: string) {
    setDeleteTargetBranchId(branchId);
    setIsModelPickerOpen(false);
    setIsPanelOpen(false);
  }

  async function handleConfirmDelete() {
    if (!deleteTargetBranch) {
      return;
    }

    try {
      setPendingHistoryActionId(deleteTargetBranch.id);
      setErrorMessage(null);

      const response = await fetchJson<DeleteConversationResponse>(
        `/api/conversations/${deleteTargetBranch.id}`,
        {
          method: 'DELETE'
        }
      );
      const deletedIds = new Set(response.deletedIds);
      const shouldResetWorkspace =
        selectedBranchId !== null && deletedIds.has(selectedBranchId);

      setBranches((currentBranches) =>
        currentBranches.filter((branch) => !deletedIds.has(branch.id))
      );

      if (shouldResetWorkspace) {
        setSelectedBranchId(null);
        setComposerValue('');
        setDraftModelId(currentDraftState?.modelId ?? deleteTargetBranch.modelId);
        setDraftParameters(
          currentDraftState?.parameters ?? { ...deleteTargetBranch.parameters }
        );
        setIsPanelOpen(false);
      }

      setDeleteTargetBranchId(null);
    } catch (error) {
      setErrorMessage('删除会话失败，请稍后重试。');
      throw error;
    } finally {
      setPendingHistoryActionId(null);
    }
  }

  async function handleSelectModel(modelId: string) {
    if (!selectedBranch) {
      const model = models.find((item) => item.id === modelId);

      if (!model) {
        return;
      }

      setDraftModelId(model.id);
      setDraftParameters({ ...model.defaultParameters });
      setIsModelPickerOpen(false);
      return;
    }

    if (selectedBranch.modelId === modelId) {
      setIsModelPickerOpen(false);
      return;
    }

    const existingBranch = branches.find(
      (branch) => branch.parentId === selectedBranch.id && branch.modelId === modelId
    );

    if (existingBranch) {
      setSelectedBranchId(existingBranch.id);
      setIsModelPickerOpen(false);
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
      setIsModelPickerOpen(false);
    } catch (error) {
      setErrorMessage(
        hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
          ? '目标模型当前不可用，请先补充环境变量配置。'
          : '模型切换失败，请稍后重试。'
      );
    }
  }

  async function handleSendMessage() {
    const trimmedContent = composerValue.trim();

    if (trimmedContent.length === 0) {
      return;
    }

    const temporaryUserMessage = {
      id: createTemporaryMessageId('temp-user'),
      role: 'user' as const,
      content: trimmedContent,
      status: 'complete' as const
    };
    const temporaryAssistantMessage = {
      id: createTemporaryMessageId('temp-assistant'),
      role: 'assistant' as const,
      content: '',
      status: 'streaming' as const
    };
    let targetBranchId = selectedBranch?.id ?? null;
    let didStageOptimisticMessage = false;

    try {
      setIsSending(true);
      setErrorMessage(null);
      setComposerValue('');

      let activeConversationId = selectedBranch?.id ?? null;
      let nextSelectedBranch = selectedBranch;

      if (!activeConversationId) {
        if (!draftModel || !effectiveDraftParameters) {
          setErrorMessage('当前没有可用模型，请先完成模型配置。');
          return;
        }

        const createdConversation = await fetchJson<{
          id: string;
          title: string;
          modelId: string;
          sourceConversationId: string | null;
          updatedAt: string;
        }>('/api/conversations', {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            title: trimmedContent.slice(0, 24) || '第一条对话',
            modelId: draftModel.id
          })
        });

        activeConversationId = createdConversation.id;
        nextSelectedBranch = {
          id: createdConversation.id,
          title: createdConversation.title,
          summary: draftBranch?.summary ?? '第一条实验对话',
          parentId: createdConversation.sourceConversationId,
          modelId: createdConversation.modelId,
          isPinned: false,
          modelProviderName: draftModel.providerName,
          modelDisplayName: draftModel.displayName,
          messages: [],
          parameters: effectiveDraftParameters,
          updatedAt: createdConversation.updatedAt
        };
      }

      const nextTimestamp = new Date().toISOString();
      targetBranchId = activeConversationId;

      if (selectedBranch) {
        setBranches((currentBranches) =>
          currentBranches.map((branch) => {
            if (branch.id !== selectedBranch.id) {
              return branch;
            }

            const nextMessages = [
              ...branch.messages,
              temporaryUserMessage,
              temporaryAssistantMessage
            ];

            return {
              ...branch,
              messages: nextMessages,
              summary: trimmedContent.slice(0, 72),
              updatedAt: nextTimestamp
            };
          })
        );
      } else if (nextSelectedBranch) {
        const createdBranch: WorkspaceBranch = {
          ...nextSelectedBranch,
          messages: [temporaryUserMessage, temporaryAssistantMessage],
          summary: trimmedContent.slice(0, 72),
          updatedAt: nextTimestamp
        };

        setBranches((currentBranches) => [
          createdBranch,
          ...currentBranches.filter((branch) => branch.id !== createdBranch.id)
        ]);
        setSelectedBranchId(createdBranch.id);
        setDraftModelId(null);
        setDraftParameters(null);
      }

      didStageOptimisticMessage = true;

      await streamConversationMessage(
        `/api/conversations/${activeConversationId}/messages`,
        {
          content: trimmedContent,
          parameters: nextSelectedBranch?.parameters ?? effectiveDraftParameters ?? undefined
        },
        (event) => {
          if (!targetBranchId) {
            return;
          }

          if (event.type === 'user_message') {
            setBranches((currentBranches) =>
              currentBranches.map((branch) =>
                branch.id === targetBranchId
                  ? {
                      ...branch,
                      messages: branch.messages.map((message) =>
                        message.id === temporaryUserMessage.id
                          ? {
                              ...event.message,
                              status: 'complete'
                            }
                          : message
                      )
                    }
                  : branch
              )
            );
            return;
          }

          if (event.type === 'assistant_delta') {
            setBranches((currentBranches) =>
              currentBranches.map((branch) =>
                branch.id === targetBranchId
                  ? {
                      ...branch,
                      messages: branch.messages.map((message) =>
                        message.id === temporaryAssistantMessage.id
                          ? {
                              ...message,
                              content: `${message.content}${event.delta}`,
                              status: 'streaming'
                            }
                          : message
                      )
                    }
                  : branch
              )
            );
            return;
          }

          if (event.type === 'assistant_done') {
            const doneTimestamp = new Date().toISOString();

            setBranches((currentBranches) =>
              currentBranches.map((branch) =>
                branch.id === targetBranchId
                  ? {
                      ...branch,
                      messages: branch.messages.map((message) =>
                        message.id === temporaryAssistantMessage.id
                          ? {
                              ...event.message,
                              status: 'complete'
                            }
                          : message
                      ),
                      summary: event.message.content.slice(0, 72),
                      updatedAt: doneTimestamp
                    }
                  : branch
              )
            );
            return;
          }

          setErrorMessage(getSendErrorMessage(new Error(event.error)));
        }
      );
    } catch (error) {
      if (!didStageOptimisticMessage) {
        setComposerValue(trimmedContent);
      } else if (targetBranchId) {
        setBranches((currentBranches) =>
          currentBranches.map((branch) =>
            branch.id === targetBranchId
              ? {
                  ...branch,
                  messages: branch.messages.map((message) =>
                    message.id === temporaryAssistantMessage.id
                      ? {
                          ...message,
                          content: '生成失败，请稍后重试。',
                          status: 'error'
                        }
                      : message
                  )
                }
              : branch
          )
        );
      }

      setErrorMessage(getSendErrorMessage(error));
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

  const activeModel =
    models.find((model) => model.id === (selectedBranch?.modelId ?? draftModelId ?? null)) ??
    draftModel ??
    null;
  const modelButtonLabel = activeModel?.displayName ?? '模型';

  function handleCreateConversation() {
    setSelectedBranchId(null);
    setComposerValue('');
    setErrorMessage(null);
    setIsPanelOpen(false);
    setIsModelPickerOpen(false);

    if (selectedBranch) {
      setDraftModelId(selectedBranch.modelId);
      setDraftParameters({ ...selectedBranch.parameters });
      return;
    }

    if (models[0]) {
      setDraftModelId((current) => current ?? models[0].id);
      setDraftParameters((current) => current ?? { ...models[0].defaultParameters });
    }
  }

  function renderModelSelector() {
    return (
      <div className={styles.modelSelector}>
        <button
          type="button"
          className={[styles.outlineButton, styles.modelTrigger].join(' ').trim()}
          onClick={() => {
            setIsModelPickerOpen((current) => !current);
            setIsPanelOpen(false);
          }}
          disabled={models.length === 0 && !isLoading}
        >
          <ModelCubeIcon />
          <span className={styles.modelTriggerLabel}>{modelButtonLabel}</span>
          <span className={styles.modelTriggerArrow} aria-hidden="true">
            ▾
          </span>
        </button>

        {isModelPickerOpen ? (
          <div className={styles.modelPicker} aria-label="模型选择列表">
            {models.map((model) => {
              const isActive = model.id === (selectedBranch?.modelId ?? draftModelId ?? null);
              const hasExistingBranch = selectedBranch
                ? branches.some(
                    (candidate) =>
                      candidate.parentId === selectedBranch.id && candidate.modelId === model.id
                  )
                : false;

              return (
                <button
                  key={model.id}
                  type="button"
                  className={[
                    styles.modelButton,
                    styles.modelPickerButton,
                    isActive ? styles.modelButtonActive : ''
                  ].join(' ').trim()}
                  onClick={() => void handleSelectModel(model.id)}
                >
                  <span className={styles.modelButtonRow}>
                    <strong>{model.displayName}</strong>
                    {isActive || hasExistingBranch ? (
                      <span className={styles.modelTag}>
                        {isActive ? '当前使用' : '已有分支'}
                      </span>
                    ) : null}
                  </span>
                  {isActive ? <span className={styles.modelCheck}>✓</span> : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    );
  }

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
              className={[styles.outlineButton, styles.topbarActionButton].join(' ').trim()}
              onClick={() => {
                setIsPanelOpen((current) => !current);
                setIsModelPickerOpen(false);
              }}
            >
              <GearIcon />
              <span>参数</span>
            </button>
            <button type="button" className={[styles.outlineButton, styles.topbarActionButton].join(' ').trim()} onClick={handleLogout}>
              退出登录
            </button>
            <div className={styles.avatar} aria-label="当前用户">
              {currentUser.email.slice(0, 1).toUpperCase()}
            </div>
          </div>
        </header>

        <section className={styles.main}>
          <WorkspaceHistory
            branches={branches}
            selectedBranchId={selectedBranch?.id ?? null}
            pendingBranchId={pendingHistoryActionId}
            onSelectBranch={setSelectedBranchId}
            onCreateConversation={handleCreateConversation}
            onTogglePin={handleTogglePin}
            onRenameBranch={handleRenameBranch}
            onRequestDelete={handleRequestDelete}
          />

          <section className={[styles.surface, styles.workspace].join(' ').trim()}>
            <div className={styles.workspaceToolbar}>{renderModelSelector()}</div>
            {!selectedBranch ? (
              <>
                {isLoading ? (
                  <div className={styles.emptyCanvas}>
                    <h3 className={styles.emptyComposerTitle}>正在加载工作台...</h3>
                    <p className={styles.emptyCopy}>正在同步历史记录、模型列表和参数状态。</p>
                  </div>
                ) : (
                  <div className={styles.emptyCanvas}>
                    <EmptyConversationIcon />
                    <h3 className={styles.emptyComposerTitle}>开始对话</h3>
                  </div>
                )}
              </>
            ) : (
              <>
              <WorkspaceChatView branch={selectedBranch} />
              </>
            )}

            <WorkspaceComposer
              value={composerValue}
              isSending={isSending}
              errorMessage={errorMessage}
              onChange={setComposerValue}
              onSend={handleSendMessage}
              submitLabel={selectedBranch ? '发送' : '发送'}
              submitAriaLabel={selectedBranch ? '发送消息' : '发送消息'}
            />
          </section>
        </section>

        {isPanelOpen && activePanelBranch ? (
          <WorkspaceParameterPanel
            branch={activePanelBranch}
            models={models}
            isDesktop={isDesktop}
            onClose={() => setIsPanelOpen(false)}
            onChangeParameters={handleParametersChange}
          />
        ) : null}

        {deleteTargetBranch ? (
          <div className={styles.confirmDialogBackdrop}>
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-conversation-title"
              className={styles.confirmDialog}
            >
              <div className={styles.confirmDialogBody}>
                <h3 id="delete-conversation-title" className={styles.confirmDialogTitle}>
                  删除会话
                </h3>
                <p className={styles.confirmDialogCopy}>
                  将删除当前会话及其所有子会话，此操作不可恢复。
                </p>
                <div className={styles.confirmDialogTarget}>{deleteTargetBranch.title}</div>
              </div>
              <div className={styles.confirmDialogActions}>
                <button
                  type="button"
                  className={styles.outlineButton}
                  onClick={() => setDeleteTargetBranchId(null)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className={styles.dangerButton}
                  disabled={pendingHistoryActionId === deleteTargetBranch.id}
                  onClick={() => void handleConfirmDelete()}
                >
                  确认删除
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
      <div className={styles.floatingAvatar}>{currentUser.email.slice(0, 1).toUpperCase()}</div>
    </main>
  );
}
