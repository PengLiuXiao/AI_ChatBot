import { describe, expect, it } from 'vitest';
import { mergeParameters } from '@/lib/parameters';

describe('mergeParameters', () => {
  it('uses model defaults when user overrides are empty', () => {
    const result = mergeParameters(
      { systemPrompt: 'base', temperature: 0.7, topP: 0.9, maxTokens: 800 },
      {}
    );

    expect(result).toEqual({
      systemPrompt: 'base',
      temperature: 0.7,
      topP: 0.9,
      maxTokens: 800
    });
  });
});
