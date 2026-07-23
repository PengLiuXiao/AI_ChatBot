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
  },
  {
    id: 'deepseek:deepseek-v4-flash',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    modelKey: 'deepseek-v4-flash',
    displayName: 'DeepSeek V4 Flash',
    shortName: 'DeepSeek V4 Flash',
    description: 'DeepSeek fast model for general chat, coding, and workflow automation.',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  },
  {
    id: 'deepseek:deepseek-v4-pro',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    modelKey: 'deepseek-v4-pro',
    displayName: 'DeepSeek V4 Pro',
    shortName: 'DeepSeek V4 Pro',
    description: 'DeepSeek high-performance model for complex reasoning and advanced tasks.',
    defaultParameters: {
      systemPrompt: 'You are a helpful and thorough assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  },
  {
    id: 'deepseek:deepseek-chat',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    modelKey: 'deepseek-chat',
    displayName: 'DeepSeek Chat',
    shortName: 'DeepSeek Chat',
    description: 'DeepSeek general conversation model.',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  },
  {
    id: 'deepseek:deepseek-reasoner',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    modelKey: 'deepseek-reasoner',
    displayName: 'DeepSeek Reasoner',
    shortName: 'DeepSeek Reasoner',
    description: 'DeepSeek step-by-step reasoning model.',
    defaultParameters: {
      systemPrompt: 'You are a logical and analytical assistant.',
      temperature: 0.5,
      topP: 0.95,
      maxTokens: 8192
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
    case 'deepseek':
      return Boolean(env.DEEPSEEK_API_KEY);
    default:
      return false;
  }
}

export function getAvailableModelCatalog(
  env: NodeJS.ProcessEnv = process.env
) {
  return MODEL_CATALOG.filter((model) => isModelConfigured(model, env));
}
