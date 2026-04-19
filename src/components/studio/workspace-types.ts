export type StudioMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
};

export type StudioModel = {
  id: string;
  providerId: string;
  providerName: string;
  modelKey: string;
  displayName: string;
  shortName: string;
  description: string;
  defaultParameters: StudioParameters;
};

export type StudioParameters = {
  systemPrompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
};

export type StudioBranch = {
  id: string;
  title: string;
  summary: string;
  badge: string;
  parentId: string | null;
  modelId: string;
  modelProviderName: string;
  modelDisplayName: string;
  messages: StudioMessage[];
  parameters: StudioParameters;
};
