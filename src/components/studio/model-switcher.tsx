'use client';

import React from 'react';
import type { CSSProperties } from 'react';

export type StudioModel = {
  id: string;
  provider: string;
  name: string;
  description: string;
};

type ModelSwitcherProps = {
  models: StudioModel[];
  selectedModelId: string;
  onSelectModel: (modelId: string) => void;
};

const containerStyle: CSSProperties = {
  display: 'grid',
  gap: 10
};

const labelStyle: CSSProperties = {
  color: '#a5b4fc',
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: '0.12em',
  textTransform: 'uppercase'
};

const buttonRowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 10
};

const buttonStyle: CSSProperties = {
  border: '1px solid rgba(148, 163, 184, 0.22)',
  borderRadius: 16,
  background: 'rgba(15, 23, 42, 0.84)',
  color: '#e2e8f0',
  padding: '0.85rem 1rem',
  textAlign: 'left',
  minWidth: 180,
  cursor: 'pointer'
};

const buttonActiveStyle: CSSProperties = {
  borderColor: 'rgba(56, 189, 248, 0.8)',
  boxShadow: '0 0 0 1px rgba(56, 189, 248, 0.18) inset',
  background: 'rgba(8, 47, 73, 0.92)'
};

const providerStyle: CSSProperties = {
  color: '#94a3b8',
  display: 'block',
  fontSize: 12,
  marginBottom: 4
};

const nameStyle: CSSProperties = {
  display: 'block',
  fontSize: 14,
  fontWeight: 700,
  marginBottom: 4
};

const descriptionStyle: CSSProperties = {
  color: '#cbd5e1',
  display: 'block',
  fontSize: 12,
  lineHeight: 1.4
};

export function ModelSwitcher({
  models,
  selectedModelId,
  onSelectModel
}: ModelSwitcherProps) {
  return (
    <div style={containerStyle}>
      <div style={labelStyle}>Model</div>
      <div style={buttonRowStyle}>
        {models.map((model) => {
          const isSelected = model.id === selectedModelId;

          return (
            <button
              key={model.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectModel(model.id)}
              style={{
                ...buttonStyle,
                ...(isSelected ? buttonActiveStyle : {})
              }}
            >
              <span style={providerStyle}>{model.provider}</span>
              <span style={nameStyle}>{model.name}</span>
              <span style={descriptionStyle}>{model.description}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
