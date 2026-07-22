import type {
  WorkspaceBranch,
  WorkspaceConversationDetail,
  WorkspaceConversationSummary,
  WorkspaceMessage,
  WorkspaceModel
} from '@/components/workspace/workspace-types';

type ApiErrorResponse = {
  error?: string;
};

type BranchRouteResponse = {
  conversation: {
    id: string;
    title: string;
    userId: string;
    modelId: string;
    sourceConversationId: string | null;
    updatedAt?: string;
  };
  messages: WorkspaceMessage[];
};

export type MessageRouteResponse = {
  userMessage: WorkspaceMessage;
  assistantMessage: WorkspaceMessage;
};

export type MessageStreamEvent =
  | {
      type: 'user_message';
      message: WorkspaceMessage;
    }
  | {
      type: 'assistant_delta';
      delta: string;
    }
  | {
      type: 'assistant_done';
      message: WorkspaceMessage;
    }
  | {
      type: 'error';
      error: string;
    };

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(status: number, code: string | null) {
    super(`REQUEST_FAILED: ${status}${code ? `:${code}` : ''}`);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = code;
  }
}

export async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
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

function parseSseFrame(frame: string): MessageStreamEvent | null {
  let event = 'message';
  const dataLines: string[] = [];

  for (const rawLine of frame.split(/\r?\n/)) {
    const line = rawLine.trimEnd();

    if (line.startsWith('event:')) {
      event = line.slice('event:'.length).trim();
      continue;
    }

    if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trimStart());
    }
  }

  if (dataLines.length === 0) {
    return null;
  }

  const data = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;

  if (event === 'user_message' && data.message) {
    return {
      type: 'user_message',
      message: data.message as WorkspaceMessage
    };
  }

  if (event === 'assistant_delta' && typeof data.delta === 'string') {
    return {
      type: 'assistant_delta',
      delta: data.delta
    };
  }

  if (event === 'assistant_done' && data.message) {
    return {
      type: 'assistant_done',
      message: data.message as WorkspaceMessage
    };
  }

  if (event === 'error') {
    return {
      type: 'error',
      error: typeof data.error === 'string' ? data.error : 'MODEL_UNAVAILABLE'
    };
  }

  return null;
}

export async function streamConversationMessage(
  url: string,
  body: {
    content: string;
    parameters?: Partial<WorkspaceBranch['parameters']>;
  },
  onEvent: (event: MessageStreamEvent) => void
) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'text/event-stream'
    },
    body: JSON.stringify({
      ...body,
      stream: true
    })
  });

  if (!response.ok) {
    let errorCode: string | null = null;

    try {
      const errorBody = (await response.json()) as ApiErrorResponse;
      errorCode = typeof errorBody.error === 'string' ? errorBody.error : null;
    } catch {
      errorCode = null;
    }

    throw new ApiRequestError(response.status, errorCode);
  }

  if (!response.body) {
    throw new ApiRequestError(503, 'MODEL_UNAVAILABLE');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split(/\n\n/);
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      const parsedEvent = parseSseFrame(frame.trim());

      if (!parsedEvent) {
        continue;
      }

      onEvent(parsedEvent);

      if (parsedEvent.type === 'error') {
        throw new ApiRequestError(503, parsedEvent.error);
      }
    }
  }

  buffer += decoder.decode();

  if (buffer.trim()) {
    const parsedEvent = parseSseFrame(buffer.trim());

    if (parsedEvent) {
      onEvent(parsedEvent);

      if (parsedEvent.type === 'error') {
        throw new ApiRequestError(503, parsedEvent.error);
      }
    }
  }
}

function createSummary(messages: WorkspaceMessage[], fallbackTitle: string) {
  const lastAssistantMessage = [...messages]
    .reverse()
    .find((message) => message.role === 'assistant');

  if (!lastAssistantMessage) {
    return `${fallbackTitle} 的分支会话。`;
  }

  return lastAssistantMessage.content.slice(0, 72);
}

export function hasApiErrorCode(error: unknown, code: string) {
  return error instanceof ApiRequestError && error.code === code;
}

export function toWorkspaceBranch(
  conversation: WorkspaceConversationDetail,
  models: WorkspaceModel[]
): WorkspaceBranch {
  const matchedModel = models.find((model) => model.id === conversation.modelId);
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
    summary: createSummary(conversation.messages, conversation.title),
    parentId: conversation.sourceConversationId,
    sourceConversationTitle: conversation.sourceConversation?.title ?? null,
    modelId: conversation.modelId,
    isPinned: conversation.isPinned,
    modelProviderName:
      conversation.model?.providerName ?? matchedModel?.providerName ?? 'Unknown',
    modelDisplayName:
      conversation.model?.displayName ?? matchedModel?.displayName ?? conversation.modelId,
    messages: conversation.messages,
    parameters: { ...defaultParameters },
    updatedAt: conversation.updatedAt ?? new Date(0).toISOString()
  };
}

export function sanitizeWorkspaceBranches(
  branches: WorkspaceBranch[],
  models: WorkspaceModel[],
  selectedBranchId: string | null
) {
  const availableModelIds = new Set(models.map((model) => model.id));
  const nextBranches = branches.filter((branch) => availableModelIds.has(branch.modelId));
  const nextSelectedBranchId = nextBranches.some((branch) => branch.id === selectedBranchId)
    ? selectedBranchId
    : (nextBranches[0]?.id ?? null);

  return {
    branches: nextBranches,
    selectedBranchId: nextSelectedBranchId
  };
}

export async function loadWorkspaceData(selectedBranchId: string | null) {
  const [models, conversations] = await Promise.all([
    fetchJson<WorkspaceModel[]>('/api/models'),
    fetchJson<WorkspaceConversationSummary[]>('/api/conversations')
  ]);

  const details = await Promise.all(
    conversations.map((conversation) =>
      fetchJson<WorkspaceConversationDetail>(`/api/conversations/${conversation.id}`)
    )
  );

  const nextState = sanitizeWorkspaceBranches(
    details.map((conversation) => toWorkspaceBranch(conversation, models)),
    models,
    selectedBranchId
  );

  return {
    models,
    branches: nextState.branches,
    selectedBranchId: nextState.selectedBranchId
  };
}

export function buildDerivedBranch(
  response: BranchRouteResponse,
  sourceBranch: WorkspaceBranch,
  model: WorkspaceModel
): WorkspaceBranch {
  return {
    id: response.conversation.id,
    title: response.conversation.title,
    summary: `从 ${sourceBranch.title} 派生，继续比较 ${model.providerName} ${model.displayName}。`,
    parentId: response.conversation.sourceConversationId,
    sourceConversationTitle: sourceBranch.title,
    modelId: response.conversation.modelId,
    isPinned: false,
    modelProviderName: model.providerName,
    modelDisplayName: model.displayName,
    messages: response.messages,
    parameters: { ...sourceBranch.parameters },
    updatedAt: response.conversation.updatedAt ?? new Date().toISOString()
  };
}
