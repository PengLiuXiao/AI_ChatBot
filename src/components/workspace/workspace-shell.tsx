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
  if (error instanceof ApiRequestError && error.code) {
    if (error.code === 'MODEL_DNS_ERROR') {
      return '无法连接模型服务：域名 apihub.agnes-ai.com 无法解析 (ENOTFOUND)。请检查网络/代理/Hosts，或在 .env.local 中配置有效可达的 AGNES_BASE_URL。';
    }
    if (error.code === 'MODEL_CONNECTION_REFUSED') {
      return '无法连接模型服务：目标服务器拒绝连接 (ECONNREFUSED)。请检查 API 地址与端口。';
    }
    if (error.code.startsWith('HTTP_')) {
      const parts = error.code.split(':');
      const statusStr = parts[0].replace('HTTP_', '');
      const detail = parts.slice(1).join(':').trim();
      return `模型接口返回错误 (HTTP ${statusStr})${detail ? `: ${detail}` : ''}`;
    }
  }
  return hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
    ? '当前模型未配置，请切换到已配置模型或补充环境变量。'
    : hasApiErrorCode(error, 'INVALID_INPUT')
      ? '请先输入你的问题，再开始第一条对话。'
      : hasApiErrorCode(error, 'MODEL_TIMEOUT')
        ? '模型响应超时，请稍后重试。'
        : '发送失败，请检查模型服务接口地址与 API Key。';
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

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.topbarButtonIcon}>
      <path d="M4 6H20M4 12H20M4 18H15" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.topbarButtonIcon}>
      <circle cx="12" cy="8" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M5.5 20C5.5 16.41 8.41 13.5 12 13.5C15.59 13.5 18.5 16.41 18.5 20" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />
    </svg>
  );
}

function ModelIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.topbarButtonIcon}>
      <path d="M12 3L19.5 7.2V16.8L12 21L4.5 16.8V7.2L12 3Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
      <path d="M12 3V12M19.5 7.2L12 12L4.5 7.2" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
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
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isCompactViewport, setIsCompactViewport] = useState(false);
  const [isModelPickerOpen, setIsModelPickerOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [pendingHistoryActionId, setPendingHistoryActionId] = useState<string | null>(null);
  const [deleteTargetBranchId, setDeleteTargetBranchId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const refreshRequestIdRef = useRef(0);
  const selectedBranchIdRef = useRef<string | null>(null);
  const composerBranchIdRef = useRef<string | null>(null);
  const modelSelectorRef = useRef<HTMLDivElement | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const historyTriggerRef = useRef<HTMLButtonElement | null>(null);
  const parameterTriggerRef = useRef<HTMLButtonElement | null>(null);
  const drawerTriggerRef = useRef<HTMLButtonElement | null>(null);
  const shouldRestoreDrawerFocusRef = useRef(false);

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') {
      return;
    }

    const query = window.matchMedia('(max-width: 860px)');
    const updateViewport = () => setIsCompactViewport(query.matches);

    updateViewport();
    query.addEventListener('change', updateViewport);
    return () => query.removeEventListener('change', updateViewport);
  }, []);

  useEffect(() => {
    if (isHistoryOpen || isPanelOpen || !shouldRestoreDrawerFocusRef.current) {
      return;
    }

    const target = drawerTriggerRef.current;
    shouldRestoreDrawerFocusRef.current = false;
    target?.focus();
  }, [isHistoryOpen, isPanelOpen]);

  useEffect(() => {
    selectedBranchIdRef.current = selectedBranchId;
  }, [selectedBranchId]);

  useEffect(() => {
    function handleDocumentPointerDown(event: MouseEvent) {
      const target = event.target as Node;

      if (!modelSelectorRef.current?.contains(target)) {
        setIsModelPickerOpen(false);
      }

      if (!userMenuRef.current?.contains(target)) {
        setIsUserMenuOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') {
        return;
      }

      shouldRestoreDrawerFocusRef.current = drawerTriggerRef.current !== null;
      setIsModelPickerOpen(false);
      setIsUserMenuOpen(false);
      setIsPanelOpen(false);
      setIsHistoryOpen(false);
    }

    document.addEventListener('mousedown', handleDocumentPointerDown);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleDocumentPointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isHistoryOpen, isPanelOpen]);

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
          sourceConversationTitle: null,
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

  async function handleCreateBranch(targetModelId?: string) {
    if (!selectedBranch) {
      return;
    }

    const modelId = targetModelId ?? selectedBranch.modelId;
    const model = models.find((item) => item.id === modelId) ?? models[0];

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
          newModelId: model.id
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
          : '创建对话分支失败，请稍后重试。'
      );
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

    await handleCreateBranch(modelId);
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
          sourceConversationTitle: null,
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
    setIsHistoryOpen(false);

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
      <div ref={modelSelectorRef} className={styles.modelSelector}>
        <button
          type="button"
          className={styles.modelTrigger}
          aria-label={modelButtonLabel}
          aria-expanded={isModelPickerOpen}
          onClick={() => {
            setIsModelPickerOpen((current) => !current);
            setIsPanelOpen(false);
            setIsUserMenuOpen(false);
          }}
          disabled={models.length === 0 && !isLoading}
        >
          <span className={styles.modelTriggerLabel}>{modelButtonLabel}</span>
          <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.modelTriggerArrow}>
            <path d="M7 9.5L12 14.5L17 9.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
          </svg>
        </button>

        {isModelPickerOpen ? (
          <div className={styles.modelPicker} role="menu" aria-label="模型选择列表">
            <div className={styles.modelPickerHeader}>
              <span>切换模型将保留当前历史并创建新对话分支</span>
            </div>
            {models.map((model) => {
              const isActive = model.id === (selectedBranch?.modelId ?? draftModelId ?? null);
              return (
                <button
                  key={model.id}
                  type="button"
                  className={[
                    styles.modelButton,
                    styles.modelPickerButton,
                    isActive ? styles.modelButtonActive : ''
                  ].join(' ').trim()}
                  role="menuitem"
                  onClick={() => void handleSelectModel(model.id)}
                >
                  <span className={styles.modelButtonRow}>
                    <strong>{model.displayName}</strong>
                    {isActive ? <span className={styles.modelTag}>当前使用</span> : <span className={styles.modelTag}>分叉衍生</span>}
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
            <span className={styles.brandMark} aria-hidden="true">L</span>
            <h1 className={styles.brandTitle}>LLM 对话平台</h1>
          </div>
          <div className={styles.topbarModel}>{renderModelSelector()}</div>
          <div className={styles.topbarActions}>
            <button
              ref={historyTriggerRef}
              type="button"
              className={[styles.iconButton, styles.mobileOnly].join(' ').trim()}
              aria-label={`切换模型，当前 ${modelButtonLabel}`}
              disabled={models.length < 2}
              onClick={() => {
                const activeIndex = models.findIndex((model) => model.id === activeModel?.id);
                const nextModel = models[(activeIndex + 1) % models.length];
                if (nextModel) {
                  void handleSelectModel(nextModel.id);
                }
              }}
            >
              <ModelIcon />
            </button>
            <button
              ref={parameterTriggerRef}
              type="button"
              className={[styles.iconButton, styles.mobileOnly].join(' ').trim()}
              aria-label="打开会话历史"
              aria-controls="conversation-history"
              aria-expanded={isHistoryOpen}
              onClick={(event) => {
                drawerTriggerRef.current = event.currentTarget;
                setIsHistoryOpen((current) => !current);
                setIsPanelOpen(false);
                setIsUserMenuOpen(false);
              }}
            >
              <MenuIcon />
            </button>
            <button
              type="button"
              className={styles.iconButton}
              aria-label="参数"
              aria-expanded={isPanelOpen}
              onClick={(event) => {
                drawerTriggerRef.current = event.currentTarget;
                setIsPanelOpen((current) => !current);
                setIsModelPickerOpen(false);
                setIsHistoryOpen(false);
                setIsUserMenuOpen(false);
              }}
            >
              <GearIcon />
            </button>
            <div ref={userMenuRef} className={styles.userMenuWrap}>
              <button
                type="button"
                className={styles.iconButton}
                aria-label="用户菜单"
                aria-expanded={isUserMenuOpen}
                onClick={() => {
                  setIsUserMenuOpen((current) => !current);
                  setIsModelPickerOpen(false);
                  setIsPanelOpen(false);
                }}
              >
                <UserIcon />
              </button>
              {isUserMenuOpen ? (
                <div className={styles.userMenu} role="menu" aria-label="用户操作">
                  <div className={styles.userEmail}>{currentUser.email}</div>
                  <button type="button" role="menuitem" onClick={handleLogout}>退出登录</button>
                </div>
              ) : null}
            </div>
          </div>
        </header>

        <section className={styles.main}>
          <WorkspaceHistory
            branches={branches}
            selectedBranchId={selectedBranch?.id ?? null}
            pendingBranchId={pendingHistoryActionId}
            isOpen={isHistoryOpen}
            isInteractive={!isCompactViewport || isHistoryOpen}
            onSelectBranch={(branchId) => {
              setSelectedBranchId(branchId);
              setIsHistoryOpen(false);
            }}
            onCreateConversation={handleCreateConversation}
            onTogglePin={handleTogglePin}
            onRenameBranch={handleRenameBranch}
            onRequestDelete={handleRequestDelete}
          />

          <section className={styles.workspace}>
            <header className={styles.workspaceHeader}>
              <div className={styles.workspaceTitleGroup}>
                <h2 className={styles.workspaceTitle}>{selectedBranch?.title ?? '新会话'}</h2>
                <p className={styles.workspaceSubtitle}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  <span>{activeModel?.displayName ?? '选择模型'}</span>
                  <span aria-hidden="true">·</span>
                  <span>当前会话</span>
                </p>
              </div>
              <div className={styles.workspaceHeaderActions}>
                {selectedBranch ? (
                  <button
                    type="button"
                    className={styles.outlineButton}
                    onClick={() => void handleCreateBranch()}
                    title="复制当前会话历史并开启独立子分支"
                  >
                    创建对话分支
                  </button>
                ) : null}
                <button
                  type="button"
                  className={[styles.outlineButton, styles.desktopParameterButton].join(' ').trim()}
                  onClick={(event) => {
                    drawerTriggerRef.current = event.currentTarget;
                    setIsPanelOpen(true);
                    setIsModelPickerOpen(false);
                  }}
                >
                  调整参数
                </button>
              </div>
            </header>

            {selectedBranch ? (
              <WorkspaceChatView branch={selectedBranch} />
            ) : (
              <div className={styles.emptyCanvas}>
                {isLoading ? (
                  <>
                    <h3 className={styles.emptyComposerTitle}>正在加载工作台...</h3>
                    <p className={styles.emptyCopy}>正在同步历史记录、模型列表和参数状态。</p>
                  </>
                ) : (
                  <>
                    <h3 className={styles.emptyComposerTitle}>从一个问题开始</h3>
                    <p className={styles.emptyCopy}>选择模型，描述目标；在会话中切换模型时，会自动创建新分支。</p>
                  </>
                )}
              </div>
            )}

            <WorkspaceComposer
              value={composerValue}
              isSending={isSending}
              errorMessage={errorMessage}
              onChange={setComposerValue}
              onSend={handleSendMessage}
              hint="内容仅保存在当前会话或分支"
              placeholder="输入问题，按 Enter 发送；Shift + Enter 换行"
              submitLabel="发送"
              submitAriaLabel="发送消息"
            />
          </section>
        </section>

        {isHistoryOpen || isPanelOpen ? (
          <button
            type="button"
            className={styles.drawerBackdrop}
            aria-label="关闭抽屉"
            onClick={() => {
              shouldRestoreDrawerFocusRef.current = drawerTriggerRef.current !== null;
              setIsHistoryOpen(false);
              setIsPanelOpen(false);
            }}
          />
        ) : null}

        {isPanelOpen && activePanelBranch ? (
          <WorkspaceParameterPanel
            branch={activePanelBranch}
            models={models}
            onClose={() => {
              shouldRestoreDrawerFocusRef.current = drawerTriggerRef.current !== null;
              setIsPanelOpen(false);
            }}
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
    </main>
  );
}
