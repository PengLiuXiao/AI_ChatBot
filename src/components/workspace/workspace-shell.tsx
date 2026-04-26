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

function buildBranchTrail(
  branch: WorkspaceBranch | null,
  branchMap: Map<string, WorkspaceBranch>
) {
  if (!branch) {
    return [];
  }

  const trail: WorkspaceBranch[] = [];
  let currentBranch: WorkspaceBranch | null = branch;

  while (currentBranch) {
    trail.unshift(currentBranch);
    currentBranch = currentBranch.parentId
      ? (branchMap.get(currentBranch.parentId) ?? null)
      : null;
  }

  return trail;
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
          modelProviderName: draftModel.providerName,
          modelDisplayName: draftModel.displayName,
          messages: [],
          parameters: effectiveDraftParameters,
          updatedAt: new Date(0).toISOString()
        }
      : null;
  const activePanelBranch = selectedBranch ?? draftBranch;
  const branchMap = useMemo(
    () => new Map(branches.map((branch) => [branch.id, branch])),
    [branches]
  );
  const selectedBranchTrail = useMemo(
    () => buildBranchTrail(selectedBranch, branchMap),
    [branchMap, selectedBranch]
  );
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

  async function handleSelectModel(modelId: string) {
    if (!selectedBranch) {
      const model = models.find((item) => item.id === modelId);

      if (!model) {
        return;
      }

      setDraftModelId(model.id);
      setDraftParameters({ ...model.defaultParameters });
      return;
    }

    if (selectedBranch.modelId === modelId) {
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
    if (composerValue.trim().length === 0) {
      return;
    }

    try {
      setIsSending(true);
      setErrorMessage(null);

      const trimmedContent = composerValue.trim();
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
          modelProviderName: draftModel.providerName,
          modelDisplayName: draftModel.displayName,
          messages: [],
          parameters: effectiveDraftParameters,
          updatedAt: createdConversation.updatedAt
        };
      }

      const response = await fetchJson<MessageRouteResponse>(
        `/api/conversations/${activeConversationId}/messages`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            content: trimmedContent,
            parameters: nextSelectedBranch?.parameters ?? effectiveDraftParameters ?? undefined
          })
        }
      );

      const nextTimestamp = new Date().toISOString();

      if (selectedBranch) {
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
              updatedAt: nextTimestamp
            };
          })
        );
      } else if (nextSelectedBranch) {
        const createdBranch: WorkspaceBranch = {
          ...nextSelectedBranch,
          messages: [response.userMessage, response.assistantMessage],
          summary: response.assistantMessage.content.slice(0, 72),
          updatedAt: nextTimestamp
        };

        setBranches([createdBranch]);
        setSelectedBranchId(createdBranch.id);
        setDraftModelId(null);
        setDraftParameters(null);
      }

      setComposerValue('');
    } catch (error) {
      setErrorMessage(
        hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
          ? '当前模型未配置，请切换到已配置模型或补充环境变量。'
          : hasApiErrorCode(error, 'INVALID_INPUT')
            ? '请先输入你的问题，再开始第一条对话。'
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

  const statusTitle = selectedBranch?.title ?? (isLoading ? '加载中...' : '输入第一条 Prompt');
  const workspaceCopy =
    errorMessage ??
    (models.length === 0 && !isLoading
      ? '当前环境还没有可用模型，请先完成模型环境变量配置。'
      : '先写下你的问题。需要调整模型、系统提示词或采样参数时，打开右侧参数面板即可。');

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

        <section className={styles.main}>
          <WorkspaceHistory
            branches={orderedBranches}
            selectedBranchId={selectedBranch?.id ?? null}
            onSelectBranch={setSelectedBranchId}
          />

          <section className={[styles.surface, styles.workspace].join(' ').trim()}>
            {!selectedBranch ? (
              <>
                <div className={styles.conversationHeader}>
                  <div>
                    <div className={styles.eyebrow}>Prompt</div>
                    <h2 className={styles.conversationTitle}>{statusTitle}</h2>
                    <p className={styles.conversationSummary}>{workspaceCopy}</p>
                  </div>
                  {draftModel ? (
                    <div className={styles.conversationBadge}>
                      {draftModel.providerName} · {draftModel.displayName}
                    </div>
                  ) : null}
                </div>

                {isLoading ? (
                  <div className={styles.emptyCanvas}>
                    <h3 className={styles.emptyComposerTitle}>正在加载工作台...</h3>
                    <p className={styles.emptyCopy}>正在同步历史记录、模型列表和参数状态。</p>
                  </div>
                ) : (
                  <>
                    <div className={styles.emptyCanvas}>
                      <h3 className={styles.emptyComposerTitle}>开始第一条对话</h3>
                      <p className={styles.emptyCopy}>首条消息会成为根会话，后续模型切换都会沿着它派生分支。</p>
                    </div>

                    <WorkspaceComposer
                      value={composerValue}
                      isSending={isSending}
                      errorMessage={errorMessage}
                      onChange={setComposerValue}
                      onSend={handleSendMessage}
                      label="输入第一条 Prompt"
                      hint="参数面板可设置模型、系统提示词、温度、Top P 与 Max Token。"
                      placeholder="输入你的第一条问题、任务目标或对比方向。"
                      submitLabel="开始第一条对话"
                      submitAriaLabel="开始第一条对话"
                    />
                  </>
                )}
              </>
            ) : (
              <>
              <div className={styles.conversationHeader}>
                <div>
                  <div className={styles.eyebrow}>Current Branch</div>
                  <h2 className={styles.conversationTitle}>{statusTitle}</h2>
                  {selectedBranchTrail.length > 1 ? (
                    <div className={styles.branchTrail} aria-label="分支脉络">
                      {selectedBranchTrail.map((branch, index) => (
                        <React.Fragment key={branch.id}>
                          {index > 0 ? <span className={styles.branchTrailDivider}>/</span> : null}
                          <span
                            className={
                              index === selectedBranchTrail.length - 1
                                ? styles.branchTrailCurrent
                                : styles.branchTrailItem
                            }
                          >
                            {branch.title}
                          </span>
                        </React.Fragment>
                      ))}
                    </div>
                  ) : null}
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
              </>
            )}
          </section>
        </section>

        {isPanelOpen && activePanelBranch ? (
          <WorkspaceParameterPanel
            branch={activePanelBranch}
            branches={orderedBranches}
            models={models}
            isDesktop={isDesktop}
            onClose={() => setIsPanelOpen(false)}
            onChangeParameters={handleParametersChange}
            onSelectModel={handleSelectModel}
          />
        ) : null}
      </div>
    </main>
  );
}
