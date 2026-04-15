import { describe, expect, it } from 'vitest';
import { branchConversation } from '@/domain/conversation/branch-service';

describe('branchConversation', () => {
  it('creates a new branch with the source conversation id when switching models', () => {
    const source = {
      id: 'conversation-123',
      title: '原始对话',
      messages: [
        {
          id: 'message-1',
          role: 'user',
          content: {
            text: 'hello',
            metadata: { language: 'zh' }
          }
        }
      ]
    };

    const result = branchConversation(source, 'model-456', 'gpt-4.1');

    expect(result.newConversation).toEqual({
      sourceConversationId: 'conversation-123',
      modelId: 'model-456',
      title: '原始对话 · gpt-4.1'
    });
  });

  it('deep copies source messages without reusing the same array reference', () => {
    const source = {
      id: 'conversation-123',
      title: '原始对话',
      messages: [
        {
          id: 'message-1',
          role: 'user',
          content: {
            text: 'hello',
            metadata: { language: 'zh' }
          }
        }
      ]
    };

    const result = branchConversation(source, 'model-456', 'gpt-4.1');

    expect(result.copiedMessages).toHaveLength(1);
    expect(result.copiedMessages).toEqual(source.messages);
    expect(result.copiedMessages).not.toBe(source.messages);

    const copiedMessage = result.copiedMessages[0];
    if (typeof copiedMessage.content === 'object' && copiedMessage.content !== null) {
      (copiedMessage.content as { metadata: { language: string } }).metadata.language = 'en';
    }

    expect(source.messages[0].content).toEqual({
      text: 'hello',
      metadata: { language: 'zh' }
    });
  });
});
