import type { StudioBranch, StudioMessage, StudioModel, StudioParameters } from './workspace-types';

const defaultParameters: StudioParameters = {
  systemPrompt: 'You are a helpful assistant that thinks in branches.',
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 2048
};

const branchMessages: Record<string, StudioMessage[]> = {
  'main-branch': [
    {
      id: 'main-system',
      role: 'system',
      content: 'Stay branch-first: keep the main branch stable while experiments happen elsewhere.'
    },
    {
      id: 'main-user',
      role: 'user',
      content: '给我一个适合产品首页的默认语气。'
    },
    {
      id: 'main-assistant',
      role: 'assistant',
      content: '主分支保持稳健、清晰、偏产品语言，避免把实验性文案写进默认体验。'
    }
  ],
  'search-experiment': [
    {
      id: 'search-system',
      role: 'system',
      content: 'Stay branch-first: changes to the model should create a new branch, not overwrite history.'
    },
    {
      id: 'search-user',
      role: 'user',
      content: 'Show me where prompt tuning lives in the workspace.'
    },
    {
      id: 'search-assistant',
      role: 'assistant',
      content: 'Use the right inspector. It stays scoped to the active branch and helps you compare tuning side by side.'
    }
  ],
  'tone-pass': [
    {
      id: 'tone-system',
      role: 'system',
      content: 'Keep responses concise, calm, and helpful for support-style conversations.'
    },
    {
      id: 'tone-user',
      role: 'user',
      content: '把文案语气再收紧一点，但不要显得冷。'
    },
    {
      id: 'tone-assistant',
      role: 'assistant',
      content: '可以减少修饰词、缩短句子，并保留一句温和的动作建议来维持亲和力。'
    }
  ]
};

export const studioModels: StudioModel[] = [
  {
    id: 'openai:gpt-4.1',
    provider: 'OpenAI',
    name: 'GPT-4.1',
    description: '适合稳定迭代与多轮对比。'
  },
  {
    id: 'anthropic:claude-sonnet',
    provider: 'Anthropic',
    name: 'Claude Sonnet',
    description: '适合需要语气打磨与长文重写的分支。'
  }
];

function cloneMessages(messages: StudioMessage[]): StudioMessage[] {
  return messages.map((message) => ({ ...message }));
}

function cloneParameters(parameters: StudioParameters): StudioParameters {
  return { ...parameters };
}

export function createInitialBranches(): StudioBranch[] {
  return [
    {
      id: 'main-branch',
      title: 'Main Branch',
      summary: '保留产品基线与稳定默认提示词。',
      badge: '固定',
      parentId: null,
      modelId: 'openai:gpt-4.1',
      messages: cloneMessages(branchMessages['main-branch']),
      parameters: cloneParameters(defaultParameters)
    },
    {
      id: 'search-experiment',
      title: 'Search Experiment',
      summary: '用于验证搜索策略、模型切换与提示词调优。',
      badge: '当前',
      parentId: null,
      modelId: 'openai:gpt-4.1',
      messages: cloneMessages(branchMessages['search-experiment']),
      parameters: cloneParameters(defaultParameters)
    },
    {
      id: 'tone-pass',
      title: 'Tone Pass',
      summary: '专门检查语气压缩后的可读性与客服感。',
      badge: '草稿',
      parentId: null,
      modelId: 'openai:gpt-4.1',
      messages: cloneMessages(branchMessages['tone-pass']),
      parameters: cloneParameters(defaultParameters)
    }
  ];
}
