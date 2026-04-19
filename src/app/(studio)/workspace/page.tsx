'use client';

import React, {
  startTransition,
  useEffect,
  useRef,
  useState
} from 'react';

import { ChatPanel } from '@/components/studio/chat-panel';
import { PromptTuningDrawer } from '@/components/studio/prompt-tuning-drawer';
import { ThreadMap } from '@/components/studio/thread-map';
import { sanitizeWorkspaceState } from '@/components/studio/workspace-state';
import type {
  StudioBranch,
  StudioMessage,
  StudioModel,
  StudioParameters
} from '@/components/studio/workspace-types';

import styles from './page.module.css';

type ConversationSummary = {
  id: string;
  title: string;
  modelId: string;
  sourceConversationId: string | null;
  updatedAt: string;
};

type ConversationDetail = ConversationSummary & {
  userId: string;
  model?: {
    id: string;
    providerName: string;
    displayName: string;
    defaultParameters: StudioParameters;
  };
  sourceConversation?: {
    id: string;
    title: string;
  } | null;
  messages: Array<{
    id: string;
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
};

type BranchRouteResponse = {
  conversation: {
    id: string;
    title: string;
    userId: string;
    modelId: string;
    sourceConversationId: string | null;
  };
  messages: Array<{
    id: string;
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
};

type MessageRouteResponse = {
  userMessage: {
    id: string;
    role: 'user';
    content: string;
  };
  assistantMessage: {
    id: string;
    role: 'assistant';
    content: string;
  };
};

type ApiErrorResponse = {
  error?: string;
};

class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null) {
    super(`REQUEST_FAILED: ${status}${code ? `:${code}` : ''}`);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

function createSummary(messages: StudioMessage[], fallbackTitle: string) {
  const lastAssistantMessage = [...messages]
    .reverse()
    .find((message) => message.role === 'assistant');

  if (!lastAssistantMessage) {
    return `${fallbackTitle} 的实时会话分支。`;
  }

  return lastAssistantMessage.content.slice(0, 72);
}

function toStudioBranch(
  conversation: ConversationDetail,
  models: StudioModel[]
): StudioBranch {
  const matchedModel = models.find((model) => model.id === conversation.modelId);
  const messages = conversation.messages.map<StudioMessage>((message) => ({
    id: message.id,
    role: message.role,
    content: message.content
  }));
  const defaultParameters =
    conversation.model?.defaultParameters ??
    matchedModel?.defaultParameters ?? {
      systemPrompt: '',
      temperature: 0.7,
      topP: 1,
      maxTokens: 2048
    };

  return {
    id: conversation.id,
    title: conversation.title,
    summary: createSummary(messages, conversation.title),
    badge: conversation.sourceConversationId ? '派生' : '基线',
    parentId: conversation.sourceConversationId,
    modelId: conversation.modelId,
    modelProviderName:
      conversation.model?.providerName ?? matchedModel?.providerName ?? 'Unknown',
    modelDisplayName:
      conversation.model?.displayName ?? matchedModel?.displayName ?? conversation.modelId,
    messages,
    parameters: { ...defaultParameters }
  };
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);

  if (!response.ok) {
    let errorCode: string | null = null;

    try {
      const body = (await response.json()) as ApiErrorResponse;
      errorCode = typeof body.error === 'string' ? body.error : null;
    } catch {
      errorCode = null;
    }

    throw new ApiRequestError(response.status, errorCode);
  }

  return response.json() as Promise<T>;
}

function hasApiErrorCode(error: unknown, code: string) {
  return error instanceof ApiRequestError && error.code === code;
}

function buildDerivedBranch(
  response: BranchRouteResponse,
  sourceBranch: StudioBranch,
  model: StudioModel
): StudioBranch {
  return {
    id: response.conversation.id,
    title: response.conversation.title,
    summary: `从 ${sourceBranch.title} 派生，继续比较 ${model.providerName} ${model.displayName}。`,
    badge: '派生',
    parentId: response.conversation.sourceConversationId,
    modelId: response.conversation.modelId,
    modelProviderName: model.providerName,
    modelDisplayName: model.displayName,
    messages: response.messages.map((message) => ({
      id: message.id,
      role: message.role,
      content: message.content
    })),
    parameters: { ...sourceBranch.parameters }
  };
}

export default function WorkspacePage() {
  const [models, setModels] = useState<StudioModel[]>([]);
  const [branches, setBranches] = useState<StudioBranch[]>([]);
  const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [composerValue, setComposerValue] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const selectedBranchIdRef = useRef<string | null>(null);
  const refreshRequestIdRef = useRef(0);
  const hasLoadedWorkspaceRef = useRef(false);
  const refreshWorkspaceRef = useRef<
    (preferredSelectedBranchId?: string | null) => Promise<void>
  >(async () => {});

  useEffect(() => {
    selectedBranchIdRef.current = selectedBranchId;
  }, [selectedBranchId]);

  useEffect(() => {
    setComposerValue('');
  }, [selectedBranchId]);

  refreshWorkspaceRef.current = async (
    preferredSelectedBranchId = selectedBranchIdRef.current
  ) => {
    const requestId = refreshRequestIdRef.current + 1;
    refreshRequestIdRef.current = requestId;

    if (!hasLoadedWorkspaceRef.current) {
      setIsLoading(true);
    }

    try {
      const [loadedModels, conversations] = await Promise.all([
        fetchJson<StudioModel[]>('/api/models'),
        fetchJson<ConversationSummary[]>('/api/conversations')
      ]);

      const details = await Promise.all(
        conversations.map((conversation) =>
          fetchJson<ConversationDetail>(`/api/conversations/${conversation.id}`)
        )
      );

      if (requestId !== refreshRequestIdRef.current) {
        return;
      }

      const nextWorkspaceState = sanitizeWorkspaceState({
        branches: details.map((conversation) => toStudioBranch(conversation, loadedModels)),
        models: loadedModels,
        selectedBranchId: preferredSelectedBranchId
      });

      startTransition(() => {
        setModels(loadedModels);
        setBranches(nextWorkspaceState.branches);
        setSelectedBranchId(nextWorkspaceState.selectedBranchId);
        setErrorMessage(null);
      });
      hasLoadedWorkspaceRef.current = true;
    } catch {
      if (requestId === refreshRequestIdRef.current) {
        setErrorMessage('工作区数据加载失败，请稍后重试。');
      }
    } finally {
      if (requestId === refreshRequestIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    void refreshWorkspaceRef.current();

    function handleFocus() {
      void refreshWorkspaceRef.current();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') {
        void refreshWorkspaceRef.current();
      }
    }

    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const selectedBranch =
    branches.find((branch) => branch.id === selectedBranchId) ?? null;

  function handleSelectBranch(branchId: string) {
    setSelectedBranchId(branchId);
    setErrorMessage(null);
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

      const response = await fetchJson<BranchRouteResponse>(
        `/api/conversations/${selectedBranch.id}/branch`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json'
          },
          body: JSON.stringify({
            newModelId: modelId
          })
        }
      );

      const derivedBranch = buildDerivedBranch(response, selectedBranch, model);

      startTransition(() => {
        setBranches((currentBranches) => [...currentBranches, derivedBranch]);
        setSelectedBranchId(derivedBranch.id);
      });
    } catch (error) {
      setErrorMessage(
        hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
          ? '目标模型当前不可用，请切换到已配置模型或补充环境变量。'
          : '模型切换失败，请确认目标模型当前可用。'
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
            {
              id: response.userMessage.id,
              role: response.userMessage.role,
              content: response.userMessage.content
            },
            {
              id: response.assistantMessage.id,
              role: response.assistantMessage.role,
              content: response.assistantMessage.content
            }
          ];

          return {
            ...branch,
            messages: nextMessages,
            summary: createSummary(nextMessages, branch.title)
          };
        })
      );
      setComposerValue('');
    } catch (error) {
      setErrorMessage(
        hasApiErrorCode(error, 'MODEL_NOT_CONFIGURED')
          ? '当前模型未配置，请切换到已配置模型或补充环境变量。'
          : '发送失败，请检查当前模型配置后重试。'
      );
    } finally {
      setIsSending(false);
    }
  }

  function handleParametersChange(nextParameters: StudioParameters) {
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

  const statusTitle = selectedBranch?.title ?? (isLoading ? '加载中...' : '暂无会话');

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.heroTop}>
            <div>
              <div className={styles.brand}>Branch-first Studio</div>
              <h1 className={styles.title}>分支工作区</h1>
              <p className={styles.subtitle}>把模型切换、提示词调优和上下文比较放到同一个工作台里，每次切换都留下可回溯的分支。</p>
            </div>
            <div className={styles.status}>
              <div className={styles.statusLabel}>当前分支</div>
              <div className={styles.statusValue} aria-label="当前分支">
                {statusTitle}
              </div>
            </div>
          </div>
        </header>

        {!selectedBranch ? (
          <section className={styles.surface}>
            <div className={styles.emptyState}>
              <h2 className={styles.emptyTitle}>
                {isLoading ? '正在加载真实工作区...' : '暂无真实会话'}
              </h2>
              <p className={styles.emptyCopy}>
                {errorMessage ??
                  (models.length === 0
                    ? '当前环境变量还没有可用模型，工作区无法初始化。'
                    : '当前数据库里没有绑定可用模型的会话，先创建一条可用会话后再进入分支工作区。')}
              </p>
            </div>
          </section>
        ) : (
          <section
            aria-label="工作区布局"
            className={[
              styles.workspace,
              isInspectorOpen ? styles.workspaceWithInspector : ''
            ].join(' ').trim()}
          >
            <aside className={[styles.rail, styles.surface].join(' ').trim()}>
              <ThreadMap
                branches={branches}
                selectedBranchId={selectedBranch.id}
                onSelectBranch={handleSelectBranch}
              />
            </aside>

            <section className={[styles.surface, styles.surfaceDense].join(' ').trim()}>
              <ChatPanel
                branch={selectedBranch}
                models={models}
                composerValue={composerValue}
                isSending={isSending}
                errorMessage={errorMessage}
                onComposerChange={setComposerValue}
                onSendMessage={handleSendMessage}
                onSelectModel={handleSelectModel}
                onOpenPromptTuning={() => setIsInspectorOpen(true)}
              />
            </section>

            {isInspectorOpen ? (
              <div className={[styles.surface, styles.inspectorRail].join(' ').trim()}>
                <PromptTuningDrawer
                  isOpen={isInspectorOpen}
                  parameters={selectedBranch.parameters}
                  onClose={() => setIsInspectorOpen(false)}
                  onChange={handleParametersChange}
                />
              </div>
            ) : null}
          </section>
        )}
      </div>
    </main>
  );
}
