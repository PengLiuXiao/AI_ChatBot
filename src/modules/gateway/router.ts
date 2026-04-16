import { anthropicAdapter } from '@/modules/gateway/anthropic-adapter';
import { deepseekAdapter } from '@/modules/gateway/deepseek-adapter';
import { openaiAdapter } from '@/modules/gateway/openai-adapter';
import { volcengineAdapter } from '@/modules/gateway/volcengine-adapter';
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

  if (deepseekAdapter.supportsModelId(modelId)) {
    return {
      providerId: deepseekAdapter.providerId,
      providerName: deepseekAdapter.providerName
    };
  }

  if (volcengineAdapter.supportsModelId(modelId)) {
    return {
      providerId: volcengineAdapter.providerId,
      providerName: volcengineAdapter.providerName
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

  if (deepseekAdapter.supportsModelId(modelId)) {
    return deepseekAdapter;
  }

  if (volcengineAdapter.supportsModelId(modelId)) {
    return volcengineAdapter;
  }

  throw new UnsupportedModelError(modelId);
}
