import type { ProviderAdapter } from '@/modules/gateway/types';

export const VOLCENGINE_PROVIDER_ID = 'volcengine';
export const VOLCENGINE_PROVIDER_NAME = 'Volcengine';

export const volcengineProvider: ProviderAdapter = {
  providerId: VOLCENGINE_PROVIDER_ID,
  providerName: VOLCENGINE_PROVIDER_NAME,
  supportsModelId(modelId: string) {
    return modelId.startsWith('volcengine:');
  }
};

export function isVolcengineModelId(modelId: string): boolean {
  return volcengineProvider.supportsModelId(modelId);
}
