import type { ParameterSnapshot } from '@/lib/parameters';

export type ProviderId = 'openai' | 'anthropic' | 'deepseek' | 'volcengine';

export type ProviderName = 'OpenAI' | 'Anthropic' | 'DeepSeek' | 'Volcengine';

export type ModelCatalogEntry = {
  id: string;
  providerId: ProviderId;
  providerName: ProviderName;
  modelKey: string;
  displayName: string;
  shortName: string;
  description: string;
  defaultParameters: ParameterSnapshot;
};

export type ProviderResolution = {
  providerId: ProviderId;
  providerName: ProviderName;
};

export type ProviderAdapter = ProviderResolution & {
  supportsModelId(modelId: string): boolean;
};
