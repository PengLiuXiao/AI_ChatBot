'use client';

import React from 'react';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceChatViewProps = {
  branch: WorkspaceBranch;
};

const roleLabelMap = {
  system: 'SYSTEM',
  user: 'USER',
  assistant: 'ASSISTANT'
} as const;

type MarkdownBlock =
  | {
      type: 'paragraph';
      text: string;
    }
  | {
      type: 'ordered-list';
      items: string[];
    };

function renderInlineMarkdown(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={`${part}-${index}`}>{part.slice(2, -2)}</strong>;
    }

    return <React.Fragment key={`${part}-${index}`}>{part}</React.Fragment>;
  });
}

function parseMarkdownBlocks(content: string): MarkdownBlock[] {
  const normalizedContent = content
    .replace(/\r\n/g, '\n')
    .replace(/\s+(\d+)\.\s+/g, '\n$1. ')
    .trim();

  if (!normalizedContent) {
    return [];
  }

  const blocks: MarkdownBlock[] = [];
  let pendingListItems: string[] = [];

  function flushList() {
    if (pendingListItems.length > 0) {
      blocks.push({
        type: 'ordered-list',
        items: pendingListItems
      });
      pendingListItems = [];
    }
  }

  for (const line of normalizedContent.split(/\n+/)) {
    const trimmedLine = line.trim();

    if (!trimmedLine) {
      flushList();
      continue;
    }

    const orderedMatch = trimmedLine.match(/^\d+\.\s+(.*)$/);

    if (orderedMatch) {
      pendingListItems.push(orderedMatch[1]);
      continue;
    }

    flushList();
    blocks.push({
      type: 'paragraph',
      text: trimmedLine
    });
  }

  flushList();

  return blocks;
}

function MarkdownMessage({ content }: { content: string }) {
  const blocks = parseMarkdownBlocks(content);

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className={styles.markdownMessage}>
      {blocks.map((block, blockIndex) => {
        if (block.type === 'ordered-list') {
          return (
            <ol key={`list-${blockIndex}`} className={styles.markdownOrderedList}>
              {block.items.map((item, itemIndex) => (
                <li key={`${item}-${itemIndex}`}>{renderInlineMarkdown(item)}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`paragraph-${blockIndex}`} className={styles.markdownParagraph}>
            {renderInlineMarkdown(block.text)}
          </p>
        );
      })}
    </div>
  );
}

function StreamingIndicator() {
  return (
    <span className={styles.typingDots} aria-label="正在生成回答">
      <span />
      <span />
      <span />
    </span>
  );
}

export function WorkspaceChatView({ branch }: WorkspaceChatViewProps) {
  return (
    <div className={styles.messages} aria-label="消息列表">
      {branch.messages.map((message) => {
        const isUser = message.role === 'user';

        return (
          <article
            key={message.id}
            className={[
              styles.message,
              isUser ? styles.messageUser : styles.messageAssistant
            ].join(' ').trim()}
          >
            <div className={styles.messageMeta}>{roleLabelMap[message.role]}</div>
            <div
              className={[
                styles.messageBubble,
                message.status === 'error' ? styles.messageBubbleError : ''
              ].join(' ').trim()}
            >
              {isUser ? message.content : null}
              {!isUser && message.status === 'streaming' && !message.content ? (
                <StreamingIndicator />
              ) : null}
              {!isUser && (message.status !== 'streaming' || message.content) ? (
                <MarkdownMessage content={message.content} />
              ) : null}
            </div>
          </article>
        );
      })}
    </div>
  );
}
