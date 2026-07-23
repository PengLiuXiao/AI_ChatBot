import { agnesProvider } from '@/modules/gateway/agnes-provider';
import { deepseekProvider } from '@/modules/gateway/deepseek-provider';
import type { ProviderAdapter, ProviderResolution } from '@/modules/gateway/types';

// Register additional providers here when onboarding new model suppliers.
const PROVIDER_REGISTRY: ProviderAdapter[] = [agnesProvider, deepseekProvider];

export class UnsupportedModelError extends Error {
  constructor(modelId: string) {
    super(`UNSUPPORTED_MODEL: ${modelId}`);
    this.name = 'UnsupportedModelError';
  }
}

export function resolveProviderByModelId(modelId: string): ProviderResolution {
  const adapter = PROVIDER_REGISTRY.find((p) => p.supportsModelId(modelId));

  if (!adapter) {
    throw new UnsupportedModelError(modelId);
  }

  return {
    providerId: adapter.providerId,
    providerName: adapter.providerName
  };
}

export function getAdapterByModelId(modelId: string): ProviderAdapter {
  const adapter = PROVIDER_REGISTRY.find((p) => p.supportsModelId(modelId));

  if (!adapter) {
    throw new UnsupportedModelError(modelId);
  }

  return adapter;
}
