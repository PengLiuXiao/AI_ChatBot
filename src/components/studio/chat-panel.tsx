'use client';

import React from 'react';
import type { CSSProperties } from 'react';

import { ModelSwitcher, type StudioModel } from './model-switcher';

export type StudioMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
};

type ChatPanelProps = {
  branchName: string;
  selectedModelId: string;
  models: StudioModel[];
  messages: StudioMessage[];
  onSelectModel: (modelId: string) => void;
  onOpenPromptTuning: () => void;
};

const containerStyle: CSSProperties = {
  display: 'grid',
  gap: 16,
  alignContent: 'start',
  border: '1px solid rgba(148, 163, 184, 0.18)',
  borderRadius: 28,
  background: 'rgba(2, 6, 23, 0.68)',
  padding: 20,
  minWidth: 0
};

const headerStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 16,
  alignItems: 'flex-start',
  justifyContent: 'space-between'
};

const eyebrowStyle: CSSProperties = {
  color: '#67e8f9',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '0.12em',
  margin: 0,
  textTransform: 'uppercase'
};

const titleStyle: CSSProperties = {
  color: '#f8fafc',
  fontSize: 24,
  fontWeight: 800,
  letterSpacing: '-0.03em',
  margin: '4px 0 0'
};

const toolbarStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 10,
  alignItems: 'center',
  justifyContent: 'flex-end'
};

const promptButtonStyle: CSSProperties = {
  border: '1px solid rgba(125, 211, 252, 0.5)',
  borderRadius: 14,
  background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.9), rgba(37, 99, 235, 0.95))',
  color: '#f8fafc',
  fontSize: 13,
  fontWeight: 700,
  padding: '0.8rem 1rem',
  cursor: 'pointer'
};

const branchPillStyle: CSSProperties = {
  border: '1px solid rgba(148, 163, 184, 0.18)',
  borderRadius: 999,
  color: '#cbd5e1',
  fontSize: 12,
  padding: '0.5rem 0.75rem'
};

const messageListStyle: CSSProperties = {
  display: 'grid',
  gap: 12
};

const messageRowStyle: CSSProperties = {
  display: 'grid',
  gap: 8,
  border: '1px solid rgba(148, 163, 184, 0.12)',
  borderRadius: 18,
  background: 'rgba(15, 23, 42, 0.72)',
  padding: 14
};

const messageMetaStyle: CSSProperties = {
  color: '#94a3b8',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase'
};

const messageTextStyle: CSSProperties = {
  color: '#e2e8f0',
  fontSize: 14,
  lineHeight: 1.6,
  margin: 0
};

const composerStyle: CSSProperties = {
  display: 'grid',
  gap: 12,
  border: '1px solid rgba(148, 163, 184, 0.16)',
  borderRadius: 20,
  background: 'rgba(15, 23, 42, 0.72)',
  padding: 16
};

const textareaStyle: CSSProperties = {
  width: '100%',
  minHeight: 96,
  border: '1px solid rgba(148, 163, 184, 0.2)',
  borderRadius: 16,
  background: 'rgba(2, 6, 23, 0.7)',
  color: '#f8fafc',
  font: 'inherit',
  padding: '0.9rem 1rem',
  resize: 'vertical'
};

const composerActionsStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 12,
  flexWrap: 'wrap',
  alignItems: 'center'
};

const hintStyle: CSSProperties = {
  color: '#94a3b8',
  fontSize: 12,
  lineHeight: 1.5,
  margin: 0
};

const sendButtonStyle: CSSProperties = {
  border: '1px solid rgba(16, 185, 129, 0.6)',
  borderRadius: 14,
  background: 'rgba(6, 95, 70, 0.88)',
  color: '#ecfeff',
  fontSize: 13,
  fontWeight: 700,
  padding: '0.75rem 1rem'
};

export function ChatPanel({
  branchName,
  selectedModelId,
  models,
  messages,
  onSelectModel,
  onOpenPromptTuning
}: ChatPanelProps) {
  return (
    <section style={containerStyle} aria-label="Chat panel">
      <div style={headerStyle}>
        <div>
          <p style={eyebrowStyle}>Workspace</p>
          <h2 style={titleStyle}>{branchName}</h2>
        </div>
        <div style={toolbarStyle}>
          <span style={branchPillStyle}>切换模型=新分支</span>
          <button type="button" onClick={onOpenPromptTuning} style={promptButtonStyle}>
            Prompt Tuning
          </button>
        </div>
      </div>

      <ModelSwitcher
        models={models}
        selectedModelId={selectedModelId}
        onSelectModel={onSelectModel}
      />

      <div style={messageListStyle} aria-label="Conversation">
        {messages.map((message) => (
          <article key={message.id} style={messageRowStyle}>
            <div style={messageMetaStyle}>{message.role}</div>
            <p style={messageTextStyle}>{message.content}</p>
          </article>
        ))}
      </div>

      <div style={composerStyle} aria-label="Composer">
        <textarea
          aria-label="Message composer"
          placeholder="Ask the current branch something specific..."
          defaultValue="试着换一个模型，然后观察右侧 Prompt Tuning 抽屉。"
          style={textareaStyle}
        />
        <div style={composerActionsStyle}>
          <p style={hintStyle}>Model changes create a new branch, so the prompt tuning stays scoped.</p>
          <button type="button" style={sendButtonStyle} disabled>
            Send
          </button>
        </div>
      </div>
    </section>
  );
}
