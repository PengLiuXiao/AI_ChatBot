export type WorkspaceMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  status?: 'complete' | 'streaming' | 'error';
};

export type WorkspaceParameters = {
  systemPrompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
};

export type WorkspaceModel = {
  id: string;
  providerId: string;
  providerName: string;
  modelKey: string;
  displayName: string;
  shortName: string;
  description: string;
  defaultParameters: WorkspaceParameters;
};

export type WorkspaceConversationSummary = {
  id: string;
  title: string;
  modelId: string;
  isPinned: boolean;
  sourceConversationId: string | null;
  updatedAt: string;
};

export type WorkspaceConversationDetail = WorkspaceConversationSummary & {
  userId: string;
  model?: {
    id: string;
    providerName: string;
    displayName: string;
    defaultParameters: WorkspaceParameters;
  };
  sourceConversation?: {
    id: string;
    title: string;
  } | null;
  messages: WorkspaceMessage[];
};

export type WorkspaceBranch = {
  id: string;
  title: string;
  summary: string;
  parentId: string | null;
  sourceConversationTitle: string | null;
  modelId: string;
  isPinned: boolean;
  modelProviderName: string;
  modelDisplayName: string;
  messages: WorkspaceMessage[];
  parameters: WorkspaceParameters;
  updatedAt: string;
};
