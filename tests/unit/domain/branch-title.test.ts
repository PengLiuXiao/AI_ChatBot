import { describe, expect, it } from 'vitest';
import { createBranchTitle } from '@/domain/conversation/branch-title';

describe('createBranchTitle', () => {
  it('formats the branch title with the source title and model short name', () => {
    expect(createBranchTitle('原始对话', 'gpt-4.1')).toBe('原始对话 · gpt-4.1');
  });
});
