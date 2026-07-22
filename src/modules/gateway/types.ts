import type { ParameterSnapshot } from '@/lib/parameters';

// Add new provider ids and names here when onboarding additional providers.
export type ProviderId = 'agnes' | (string & {});

export type ProviderName = 'Agnes' | (string & {});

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
