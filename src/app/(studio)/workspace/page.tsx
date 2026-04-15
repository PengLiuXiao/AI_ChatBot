'use client';

import React from 'react';
import type { CSSProperties } from 'react';
import { useState } from 'react';

import { ChatPanel, type StudioMessage } from '@/components/studio/chat-panel';
import { PromptTuningDrawer } from '@/components/studio/prompt-tuning-drawer';
import { ThreadMap, type StudioThread } from '@/components/studio/thread-map';
import { type StudioModel } from '@/components/studio/model-switcher';

const threads: StudioThread[] = [
  {
    id: 'main-branch',
    title: 'Main Branch',
    summary: 'Baseline prompt with the current product context and constraints.',
    badge: 'Pinned'
  },
  {
    id: 'search-experiment',
    title: 'Search Experiment',
    summary: 'Branch created for a model switch while iterating on discovery.',
    badge: 'Active'
  },
  {
    id: 'tone-pass',
    title: 'Tone Pass',
    summary: 'Refined prompt for a concise, friendly support voice.',
    badge: 'Draft'
  }
];

const models: StudioModel[] = [
  {
    id: 'openai:gpt-4.1',
    provider: 'OpenAI',
    name: 'GPT-4.1',
    description: 'Strong default for fast branch-first iteration.'
  },
  {
    id: 'anthropic:claude-sonnet',
    provider: 'Anthropic',
    name: 'Claude Sonnet',
    description: 'Useful when the branch needs careful rewriting.'
  }
];

const messages: StudioMessage[] = [
  {
    id: 'system-1',
    role: 'system',
    content: 'Stay branch-first: changes to the model should create a new branch, not overwrite history.'
  },
  {
    id: 'user-1',
    role: 'user',
    content: 'Show me where prompt tuning lives in the workspace.'
  },
  {
    id: 'assistant-1',
    role: 'assistant',
    content: 'Use the right drawer. The button stays visible in the chat header, and the drawer is hidden by default.'
  }
];

const defaultParameters = {
  systemPrompt: 'You are a helpful assistant that thinks in branches.',
  temperature: 0.7,
  topP: 0.9,
  maxTokens: 2048
};

const pageStyle: CSSProperties = {
  minHeight: '100vh',
  padding: 20,
  background:
    'radial-gradient(circle at top left, rgba(56, 189, 248, 0.14), transparent 28%), radial-gradient(circle at top right, rgba(16, 185, 129, 0.12), transparent 24%), linear-gradient(180deg, #08111f 0%, #0f172a 100%)',
  color: '#f8fafc'
};

const shellStyle: CSSProperties = {
  display: 'grid',
  gap: 18,
  maxWidth: 1600,
  margin: '0 auto'
};

const headerStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 16,
  alignItems: 'center',
  justifyContent: 'space-between',
  border: '1px solid rgba(148, 163, 184, 0.16)',
  borderRadius: 28,
  background: 'rgba(15, 23, 42, 0.72)',
  padding: '18px 20px'
};

const titleBlockStyle: CSSProperties = {
  display: 'grid',
  gap: 6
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
  fontSize: 20,
  fontWeight: 800,
  letterSpacing: '-0.03em',
  margin: 0
};

const subtitleStyle: CSSProperties = {
  color: '#cbd5e1',
  fontSize: 13,
  lineHeight: 1.6,
  margin: 0
};

const statusStyle: CSSProperties = {
  display: 'grid',
  gap: 6,
  justifyItems: 'end'
};

const statusLabelStyle: CSSProperties = {
  color: '#94a3b8',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '0.08em',
  textTransform: 'uppercase'
};

const statusValueStyle: CSSProperties = {
  color: '#f8fafc',
  fontSize: 14,
  fontWeight: 700
};

const workspaceStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 18,
  alignItems: 'stretch'
};

const leftColumnStyle: CSSProperties = {
  flex: '1 1 280px',
  minWidth: 260
};

const centerColumnStyle: CSSProperties = {
  flex: '2 1 560px',
  minWidth: 320
};

const rightColumnStyle: CSSProperties = {
  flex: '1 1 320px',
  minWidth: 300
};

export default function WorkspacePage() {
  const [selectedThreadId, setSelectedThreadId] = useState(threads[1].id);
  const [selectedModelId, setSelectedModelId] = useState(models[0].id);
  const [isPromptTuningOpen, setIsPromptTuningOpen] = useState(false);

  const selectedThread = threads.find((thread) => thread.id === selectedThreadId) ?? threads[0];

  return (
    <main style={pageStyle}>
      <div style={shellStyle}>
        <header style={headerStyle}>
          <div style={titleBlockStyle}>
            <p style={eyebrowStyle}>Branch-first Studio</p>
            <h1 style={titleStyle}>Workspace</h1>
            <p style={subtitleStyle}>Left map, center chat, right tuning drawer. Model changes always fork into a new branch.</p>
          </div>
          <div style={statusStyle}>
            <span style={statusLabelStyle}>Active branch</span>
            <span style={statusValueStyle}>{selectedThread.title}</span>
          </div>
        </header>

        <section style={workspaceStyle} aria-label="Workspace layout">
          <div style={leftColumnStyle}>
            <ThreadMap
              threads={threads}
              selectedThreadId={selectedThreadId}
              onSelectThread={setSelectedThreadId}
            />
          </div>

          <div style={centerColumnStyle}>
            <ChatPanel
              branchName={selectedThread.title}
              selectedModelId={selectedModelId}
              models={models}
              messages={messages}
              onSelectModel={setSelectedModelId}
              onOpenPromptTuning={() => setIsPromptTuningOpen(true)}
            />
          </div>

          {isPromptTuningOpen ? (
            <div style={rightColumnStyle}>
              <PromptTuningDrawer
                systemPrompt={defaultParameters.systemPrompt}
                temperature={defaultParameters.temperature}
                topP={defaultParameters.topP}
                maxTokens={defaultParameters.maxTokens}
              />
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
