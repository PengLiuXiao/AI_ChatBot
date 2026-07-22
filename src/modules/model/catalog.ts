import type { ModelCatalogEntry } from '@/modules/gateway/types';

export const MODEL_CATALOG: ModelCatalogEntry[] = [
  {
    id: 'agnes:agnes-2.0-flash',
    providerId: 'agnes',
    providerName: 'Agnes',
    modelKey: 'agnes-2.0-flash',
    displayName: 'Agnes 2.0 Flash',
    shortName: 'Agnes Flash',
    description: 'Agnes AI fast model for general chat and lightweight reasoning.',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  }
];

export function findModelById(modelId: string) {
  const [providerId, modelKey] = modelId.split(':');

  return MODEL_CATALOG.find(
    (model) => model.providerId === providerId && model.modelKey === modelKey
  );
}

// Add new provider cases here when onboarding additional model suppliers.
export function isModelConfigured(
  model: ModelCatalogEntry,
  env: NodeJS.ProcessEnv = process.env
) {
  switch (model.providerId) {
    case 'agnes':
      return Boolean(env.AGNES_API_KEY);
    default:
      return false;
  }
}

export function getAvailableModelCatalog(
  env: NodeJS.ProcessEnv = process.env
) {
  return MODEL_CATALOG.filter((model) => isModelConfigured(model, env));
}
