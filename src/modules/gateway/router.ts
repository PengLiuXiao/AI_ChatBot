import { anthropicAdapter } from '@/modules/gateway/anthropic-adapter';
import { openaiAdapter } from '@/modules/gateway/openai-adapter';
import type { ProviderResolution } from '@/modules/gateway/types';

export class UnsupportedModelError extends Error {
  constructor(modelId: string) {
    super(`UNSUPPORTED_MODEL: ${modelId}`);
    this.name = 'UnsupportedModelError';
  }
}

export function resolveProviderByModelId(modelId: string): ProviderResolution {
  if (openaiAdapter.supportsModelId(modelId)) {
    return {
      providerId: openaiAdapter.providerId,
      providerName: openaiAdapter.providerName
    };
  }

  if (anthropicAdapter.supportsModelId(modelId)) {
    return {
      providerId: anthropicAdapter.providerId,
      providerName: anthropicAdapter.providerName
    };
  }

  throw new UnsupportedModelError(modelId);
}

export function getAdapterByModelId(modelId: string) {
  if (openaiAdapter.supportsModelId(modelId)) {
    return openaiAdapter;
  }

  if (anthropicAdapter.supportsModelId(modelId)) {
    return anthropicAdapter;
  }

  throw new UnsupportedModelError(modelId);
}
