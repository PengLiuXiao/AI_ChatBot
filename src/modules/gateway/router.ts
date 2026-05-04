import { anthropicProvider } from '@/modules/gateway/anthropic-provider';
import { deepseekProvider } from '@/modules/gateway/deepseek-provider';
import { openaiProvider } from '@/modules/gateway/openai-provider';
import { volcengineProvider } from '@/modules/gateway/volcengine-provider';
import type { ProviderResolution } from '@/modules/gateway/types';

export class UnsupportedModelError extends Error {
  constructor(modelId: string) {
    super(`UNSUPPORTED_MODEL: ${modelId}`);
    this.name = 'UnsupportedModelError';
  }
}

export function resolveProviderByModelId(modelId: string): ProviderResolution {
  if (openaiProvider.supportsModelId(modelId)) {
    return {
      providerId: openaiProvider.providerId,
      providerName: openaiProvider.providerName
    };
  }

  if (anthropicProvider.supportsModelId(modelId)) {
    return {
      providerId: anthropicProvider.providerId,
      providerName: anthropicProvider.providerName
    };
  }

  if (deepseekProvider.supportsModelId(modelId)) {
    return {
      providerId: deepseekProvider.providerId,
      providerName: deepseekProvider.providerName
    };
  }

  if (volcengineProvider.supportsModelId(modelId)) {
    return {
      providerId: volcengineProvider.providerId,
      providerName: volcengineProvider.providerName
    };
  }

  throw new UnsupportedModelError(modelId);
}

export function getAdapterByModelId(modelId: string) {
  if (openaiProvider.supportsModelId(modelId)) {
    return openaiProvider;
  }

  if (anthropicProvider.supportsModelId(modelId)) {
    return anthropicProvider;
  }

  if (deepseekProvider.supportsModelId(modelId)) {
    return deepseekProvider;
  }

  if (volcengineProvider.supportsModelId(modelId)) {
    return volcengineProvider;
  }

  throw new UnsupportedModelError(modelId);
}
