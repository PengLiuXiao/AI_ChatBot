export type StudioMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
};

export type StudioModel = {
  id: string;
  provider: string;
  name: string;
  description: string;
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
  messages: StudioMessage[];
  parameters: StudioParameters;
};
