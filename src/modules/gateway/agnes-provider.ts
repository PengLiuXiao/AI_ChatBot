import type { ProviderAdapter } from '@/modules/gateway/types';

export const AGNES_PROVIDER_ID = 'agnes';
export const AGNES_PROVIDER_NAME = 'Agnes';

export const agnesProvider: ProviderAdapter = {
  providerId: AGNES_PROVIDER_ID,
  providerName: AGNES_PROVIDER_NAME,
  supportsModelId(modelId: string) {
    return modelId.startsWith('agnes:');
  }
};

export function isAgnesModelId(modelId: string): boolean {
  return agnesProvider.supportsModelId(modelId);
}
