import { describe, expect, it } from 'vitest';

import {
  UnsupportedModelError,
  resolveProviderByModelId
} from '@/modules/gateway/router';

describe('resolveProviderByModelId', () => {
  it('resolves agnes model ids to the agnes provider', () => {
    expect(resolveProviderByModelId('agnes:agnes-2.0-flash')).toEqual({
      providerId: 'agnes',
      providerName: 'Agnes'
    });
  });

  it('resolves deepseek model ids to the deepseek provider', () => {
    expect(resolveProviderByModelId('deepseek:deepseek-v4-flash')).toEqual({
      providerId: 'deepseek',
      providerName: 'DeepSeek'
    });
  });

  it('throws UNSUPPORTED_MODEL for unknown model ids', () => {
    expect(() => resolveProviderByModelId('openai:gpt-4.1')).toThrow(
      UnsupportedModelError
    );
    expect(() => resolveProviderByModelId('google:gemini-2.0')).toThrow(
      'UNSUPPORTED_MODEL'
    );
  });
});
