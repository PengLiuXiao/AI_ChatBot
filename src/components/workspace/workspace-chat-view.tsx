'use client';

import React from 'react';

import type { WorkspaceBranch } from './workspace-types';
import styles from './workspace-shell.module.css';

type WorkspaceChatViewProps = {
  branch: WorkspaceBranch;
};

type MarkdownBlock =
  | {
      type: 'paragraph';
      text: string;
    }
  | {
      type: 'ordered-list';
      items: string[];
    }
  | {
      type: 'unordered-list';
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
  let pendingListType: 'ordered-list' | 'unordered-list' = 'ordered-list';

  function flushList() {
    if (pendingListItems.length > 0) {
      blocks.push({
        type: pendingListType,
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
    const unorderedMatch = trimmedLine.match(/^[-*]\s+(.*)$/);

    if (orderedMatch) {
      if (pendingListItems.length > 0 && pendingListType !== 'ordered-list') {
        flushList();
      }
      pendingListType = 'ordered-list';
      pendingListItems.push(orderedMatch[1]);
      continue;
    }

    if (unorderedMatch) {
      if (pendingListItems.length > 0 && pendingListType !== 'unordered-list') {
        flushList();
      }
      pendingListType = 'unordered-list';
      pendingListItems.push(unorderedMatch[1]);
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

        if (block.type === 'unordered-list') {
          return (
            <ul key={`list-${blockIndex}`} className={styles.markdownUnorderedList}>
              {block.items.map((item, itemIndex) => (
                <li key={`${item}-${itemIndex}`}>{renderInlineMarkdown(item)}</li>
              ))}
            </ul>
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
        const isSystem = message.role === 'system';

        return (
          <article
            key={message.id}
            className={[
              styles.message,
              isUser ? styles.messageUser : styles.messageAssistant
            ].join(' ').trim()}
          >
            <div className={[styles.messageAvatar, isUser ? styles.messageAvatarUser : ''].join(' ').trim()}>
              {isUser ? '你' : isSystem ? 'S' : 'AI'}
            </div>
            <div className={styles.messageBody}>
              <div className={styles.messageMeta}>
                {isUser ? '你' : isSystem ? '系统' : branch.modelDisplayName}
              </div>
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
            </div>
          </article>
        );
      })}
    </div>
  );
}
