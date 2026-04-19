import type { ModelCatalogEntry } from '@/modules/gateway/types';

export const MODEL_CATALOG: ModelCatalogEntry[] = [
  {
    id: 'openai:gpt-4.1',
    providerId: 'openai',
    providerName: 'OpenAI',
    modelKey: 'gpt-4.1',
    displayName: 'GPT-4.1',
    shortName: 'GPT-4.1',
    description: 'OpenAI general-purpose model for high-quality reasoning and chat.',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  },
  {
    id: 'anthropic:claude-sonnet',
    providerId: 'anthropic',
    providerName: 'Anthropic',
    modelKey: 'claude-sonnet',
    displayName: 'Claude Sonnet',
    shortName: 'Claude Sonnet',
    description: 'Anthropic balanced model for strong writing, coding, and reasoning.',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant.',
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
    displayName: 'DeepSeek Chat (V3)',
    shortName: 'V3',
    description: 'DeepSeek V3 model for general conversation.',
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
    displayName: 'DeepSeek Reasoner (R1)',
    shortName: 'R1',
    description: 'DeepSeek R1 model with advanced reasoning.',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  },
  {
    id: 'volcengine:doubao-pro',
    providerId: 'volcengine',
    providerName: 'Volcengine',
    modelKey: 'doubao-pro',
    displayName: 'Doubao Pro',
    shortName: 'Doubao',
    description: 'Volcengine Doubao Pro model.',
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

export function isModelConfigured(
  model: ModelCatalogEntry,
  env: NodeJS.ProcessEnv = process.env
) {
  switch (model.providerId) {
    case 'openai':
      return Boolean(env.OPENAI_API_KEY);
    case 'anthropic':
      return Boolean(env.ANTHROPIC_API_KEY);
    case 'deepseek':
      return Boolean(env.DEEPSEEK_API_KEY);
    case 'volcengine':
      return Boolean(env.VOLCENGINE_API_KEY && env.VOLCENGINE_EP_ID);
    default:
      return false;
  }
}

export function getAvailableModelCatalog(
  env: NodeJS.ProcessEnv = process.env
) {
  return MODEL_CATALOG.filter((model) => isModelConfigured(model, env));
}
