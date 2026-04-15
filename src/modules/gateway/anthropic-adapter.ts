import type { ProviderAdapter } from '@/modules/gateway/types';

export const ANTHROPIC_PROVIDER_ID = 'anthropic';
export const ANTHROPIC_PROVIDER_NAME = 'Anthropic';

export const anthropicAdapter: ProviderAdapter = {
  providerId: ANTHROPIC_PROVIDER_ID,
  providerName: ANTHROPIC_PROVIDER_NAME,
  supportsModelId(modelId: string) {
    return modelId.startsWith('anthropic:');
  }
};

export function isAnthropicModelId(modelId: string): boolean {
  return anthropicAdapter.supportsModelId(modelId);
}
