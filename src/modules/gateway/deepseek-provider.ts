import type { ProviderAdapter } from '@/modules/gateway/types';

export const DEEPSEEK_PROVIDER_ID = 'deepseek';
export const DEEPSEEK_PROVIDER_NAME = 'DeepSeek';

export const deepseekProvider: ProviderAdapter = {
  providerId: DEEPSEEK_PROVIDER_ID,
  providerName: DEEPSEEK_PROVIDER_NAME,
  supportsModelId(modelId: string) {
    return modelId.startsWith('deepseek:');
  }
};

export function isDeepSeekModelId(modelId: string): boolean {
  return deepseekProvider.supportsModelId(modelId);
}
