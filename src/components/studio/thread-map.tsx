'use client';

import React from 'react';
import type { CSSProperties } from 'react';

export type StudioThread = {
  id: string;
  title: string;
  summary: string;
  badge: string;
};

type ThreadMapProps = {
  threads: StudioThread[];
  selectedThreadId: string;
  onSelectThread: (threadId: string) => void;
};

const containerStyle: CSSProperties = {
  display: 'grid',
  gap: 14,
  alignContent: 'start',
  border: '1px solid rgba(148, 163, 184, 0.18)',
  borderRadius: 24,
  background: 'rgba(15, 23, 42, 0.72)',
  padding: 18
};

const headingStyle: CSSProperties = {
  color: '#f8fafc',
  fontSize: 16,
  fontWeight: 700,
  margin: 0
};

const helpStyle: CSSProperties = {
  color: '#94a3b8',
  fontSize: 13,
  lineHeight: 1.5,
  margin: 0
};

const listStyle: CSSProperties = {
  display: 'grid',
  gap: 10,
  margin: 0,
  padding: 0,
  listStyle: 'none'
};

const itemStyle: CSSProperties = {
  border: '1px solid rgba(148, 163, 184, 0.16)',
  borderRadius: 18,
  background: 'rgba(2, 6, 23, 0.5)',
  padding: 14,
  cursor: 'pointer',
  textAlign: 'left'
};

const activeItemStyle: CSSProperties = {
  borderColor: 'rgba(56, 189, 248, 0.8)',
  background: 'rgba(8, 47, 73, 0.7)'
};

const itemTitleStyle: CSSProperties = {
  color: '#f8fafc',
  display: 'block',
  fontSize: 14,
  fontWeight: 700,
  marginBottom: 6
};

const itemSummaryStyle: CSSProperties = {
  color: '#cbd5e1',
  display: 'block',
  fontSize: 12,
  lineHeight: 1.5
};

const badgeStyle: CSSProperties = {
  color: '#67e8f9',
  display: 'inline-block',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.08em',
  marginBottom: 8,
  textTransform: 'uppercase'
};

export function ThreadMap({
  threads,
  selectedThreadId,
  onSelectThread
}: ThreadMapProps) {
  return (
    <aside style={containerStyle} aria-label="Thread map">
      <div>
        <p style={headingStyle}>Branch stack</p>
        <p style={helpStyle}>Start from a branch, then fork the model when the prompt changes.</p>
      </div>
      <ul style={listStyle}>
        {threads.map((thread) => {
          const isSelected = thread.id === selectedThreadId;

          return (
            <li key={thread.id}>
              <button
                type="button"
              onClick={() => onSelectThread(thread.id)}
              style={{
                ...itemStyle,
                ...(isSelected ? activeItemStyle : {})
              }}
            >
                <span style={badgeStyle}>{thread.badge}</span>
                <span style={itemTitleStyle}>{thread.title}</span>
                <span style={itemSummaryStyle}>{thread.summary}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
