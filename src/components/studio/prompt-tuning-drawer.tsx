'use client';

import React from 'react';
import type { CSSProperties } from 'react';

type PromptTuningDrawerProps = {
  systemPrompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
};

const drawerStyle: CSSProperties = {
  display: 'grid',
  gap: 16,
  alignContent: 'start',
  border: '1px solid rgba(148, 163, 184, 0.18)',
  borderRadius: 28,
  background: 'rgba(15, 23, 42, 0.88)',
  padding: 20,
  minWidth: 0
};

const headerStyle: CSSProperties = {
  display: 'grid',
  gap: 8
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

const copyStyle: CSSProperties = {
  color: '#cbd5e1',
  fontSize: 13,
  lineHeight: 1.6,
  margin: 0
};

const fieldGroupStyle: CSSProperties = {
  display: 'grid',
  gap: 12
};

const labelStyle: CSSProperties = {
  display: 'grid',
  gap: 8,
  color: '#e2e8f0',
  fontSize: 13,
  fontWeight: 700
};

const inputStyle: CSSProperties = {
  width: '100%',
  border: '1px solid rgba(148, 163, 184, 0.2)',
  borderRadius: 16,
  background: 'rgba(2, 6, 23, 0.72)',
  color: '#f8fafc',
  font: 'inherit',
  padding: '0.85rem 0.95rem'
};

const textareaStyle: CSSProperties = {
  ...inputStyle,
  minHeight: 180,
  resize: 'vertical'
};

const metricsStyle: CSSProperties = {
  display: 'grid',
  gap: 10,
  gridTemplateColumns: 'repeat(3, minmax(0, 1fr))'
};

const metricLabelStyle: CSSProperties = {
  display: 'grid',
  gap: 6,
  color: '#e2e8f0',
  fontSize: 13,
  fontWeight: 700
};

const metricInputStyle: CSSProperties = {
  ...inputStyle,
  textAlign: 'center'
};

const noteStyle: CSSProperties = {
  border: '1px solid rgba(56, 189, 248, 0.24)',
  borderRadius: 18,
  background: 'rgba(8, 47, 73, 0.46)',
  color: '#bae6fd',
  fontSize: 13,
  lineHeight: 1.6,
  margin: 0,
  padding: '0.9rem 1rem'
};

export function PromptTuningDrawer({
  systemPrompt,
  temperature,
  topP,
  maxTokens
}: PromptTuningDrawerProps) {
  return (
    <aside style={drawerStyle} data-side="right" aria-label="Prompt Tuning">
      <div style={headerStyle}>
        <p style={eyebrowStyle}>Inspector</p>
        <h2 style={titleStyle}>Prompt Tuning</h2>
        <p style={copyStyle}>Tuning stays on the branch, so model changes remain easy to compare.</p>
      </div>

      <p style={noteStyle}>切换模型=新分支</p>

      <div style={fieldGroupStyle}>
        <label style={labelStyle}>
          System Prompt
          <textarea
            aria-label="System Prompt"
            defaultValue={systemPrompt}
            style={textareaStyle}
          />
        </label>

        <div style={metricsStyle}>
          <label style={metricLabelStyle}>
            Temperature
            <input
              aria-label="Temperature"
              type="number"
              min="0"
              max="2"
              step="0.1"
              defaultValue={temperature}
              style={metricInputStyle}
            />
          </label>

          <label style={metricLabelStyle}>
            Top P
            <input
              aria-label="Top P"
              type="number"
              min="0"
              max="1"
              step="0.01"
              defaultValue={topP}
              style={metricInputStyle}
            />
          </label>

          <label style={metricLabelStyle}>
            Max Tokens
            <input
              aria-label="Max Tokens"
              type="number"
              min="1"
              step="1"
              defaultValue={maxTokens}
              style={metricInputStyle}
            />
          </label>
        </div>
      </div>
    </aside>
  );
}
