import { describe, expect, it } from 'vitest';

import {
  UnsupportedModelError,
  resolveProviderByModelId
} from '@/modules/gateway/router';

describe('resolveProviderByModelId', () => {
  it('resolves openai model ids to the openai provider', () => {
    expect(resolveProviderByModelId('openai:gpt-4.1')).toEqual({
      providerId: 'openai',
      providerName: 'OpenAI'
    });
  });

  it('resolves anthropic model ids to the anthropic provider', () => {
    expect(resolveProviderByModelId('anthropic:claude-sonnet')).toEqual({
      providerId: 'anthropic',
      providerName: 'Anthropic'
    });
  });

  it('throws UNSUPPORTED_MODEL for unknown model ids', () => {
    expect(() => resolveProviderByModelId('google:gemini-2.0')).toThrow(
      UnsupportedModelError
    );
    expect(() => resolveProviderByModelId('google:gemini-2.0')).toThrow(
      'UNSUPPORTED_MODEL'
    );
  });
});
