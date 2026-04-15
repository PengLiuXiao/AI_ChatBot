import type { ProviderAdapter } from '@/modules/gateway/types';

export const OPENAI_PROVIDER_ID = 'openai';
export const OPENAI_PROVIDER_NAME = 'OpenAI';

export const openaiAdapter: ProviderAdapter = {
  providerId: OPENAI_PROVIDER_ID,
  providerName: OPENAI_PROVIDER_NAME,
  supportsModelId(modelId: string) {
    return modelId.startsWith('openai:');
  }
};

export function isOpenAIModelId(modelId: string): boolean {
  return openaiAdapter.supportsModelId(modelId);
}
