import { createBranchTitle } from '@/domain/conversation/branch-title';

export type ConversationMessage = {
  id: string;
  role: string;
  content: unknown;
};

export type ConversationSource = {
  id: string;
  title: string;
  messages: ConversationMessage[];
};

export type BranchedConversation = {
  sourceConversationId: string;
  modelId: string;
  title: string;
};

export function branchConversation(
  source: ConversationSource,
  newModelId: string,
  modelShortName: string
): {
  newConversation: BranchedConversation;
  copiedMessages: ConversationMessage[];
} {
  return {
    newConversation: {
      sourceConversationId: source.id,
      modelId: newModelId,
      title: createBranchTitle(source.title, modelShortName)
    },
    copiedMessages: structuredClone(source.messages)
  };
}
