import { describe, expect, it } from 'vitest';

import type { StudioBranch, StudioModel } from '@/components/studio/workspace-types';
import { sanitizeWorkspaceState } from '@/components/studio/workspace-state';

const models: StudioModel[] = [
  {
    id: 'deepseek:deepseek-chat',
    providerId: 'deepseek',
    providerName: 'DeepSeek',
    modelKey: 'deepseek-chat',
    displayName: 'DeepSeek Chat (V3)',
    shortName: 'V3',
    description: 'DeepSeek V3 model',
    defaultParameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  }
];

const branches: StudioBranch[] = [
  {
    id: 'openai-root',
    title: 'OpenAI Root',
    summary: '旧的不可用基线',
    badge: '基线',
    parentId: null,
    modelId: 'openai:gpt-4.1',
    modelProviderName: 'OpenAI',
    modelDisplayName: 'GPT-4.1',
    messages: [],
    parameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  },
  {
    id: 'deepseek-branch',
    title: 'DeepSeek Branch',
    summary: '当前可用分支',
    badge: '派生',
    parentId: 'openai-root',
    modelId: 'deepseek:deepseek-chat',
    modelProviderName: 'DeepSeek',
    modelDisplayName: 'DeepSeek Chat (V3)',
    messages: [],
    parameters: {
      systemPrompt: 'You are a helpful assistant.',
      temperature: 0.7,
      topP: 1,
      maxTokens: 4096
    }
  }
];

describe('sanitizeWorkspaceState', () => {
  it('keeps the current selection when the branch remains available', () => {
    expect(
      sanitizeWorkspaceState({
        branches: [branches[1], branches[0]],
        models,
        selectedBranchId: 'deepseek-branch'
      })
    ).toEqual({
      branches: [branches[1]],
      selectedBranchId: 'deepseek-branch'
    });
  });

  it('removes unavailable branches and falls back to the first available selection', () => {
    expect(
      sanitizeWorkspaceState({
        branches,
        models,
        selectedBranchId: 'openai-root'
      })
    ).toEqual({
      branches: [branches[1]],
      selectedBranchId: 'deepseek-branch'
    });
  });

  it('returns an empty selection when no available branches remain', () => {
    expect(
      sanitizeWorkspaceState({
        branches: [branches[0]],
        models,
        selectedBranchId: 'openai-root'
      })
    ).toEqual({
      branches: [],
      selectedBranchId: null
    });
  });
});
