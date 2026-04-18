'use client';

import React, { useState } from 'react';

import { ChatPanel } from '@/components/studio/chat-panel';
import { PromptTuningDrawer } from '@/components/studio/prompt-tuning-drawer';
import { ThreadMap } from '@/components/studio/thread-map';
import { createInitialBranches, studioModels } from '@/components/studio/workspace-fixtures';
import type { StudioBranch, StudioModel, StudioParameters } from '@/components/studio/workspace-types';

import styles from './page.module.css';

const defaultSelectedBranchId = 'search-experiment';

function makeDerivedBranchId(sourceId: string, modelId: string) {
  return `${sourceId}--${modelId.replace(/[^a-z0-9]+/gi, '-')}`;
}

function buildDerivedBranch(sourceBranch: StudioBranch, model: StudioModel): StudioBranch {
  return {
    ...sourceBranch,
    id: makeDerivedBranchId(sourceBranch.id, model.id),
    title: `${sourceBranch.title} · ${model.name}`,
    summary: `从 ${sourceBranch.title} 派生，继续比较 ${model.provider} ${model.name} 的回答与调优。`,
    badge: '派生',
    parentId: sourceBranch.id,
    modelId: model.id,
    messages: sourceBranch.messages.map((message) => ({ ...message })),
    parameters: { ...sourceBranch.parameters }
  };
}

export default function WorkspacePage() {
  const [branches, setBranches] = useState<StudioBranch[]>(() => createInitialBranches());
  const [selectedBranchId, setSelectedBranchId] = useState(defaultSelectedBranchId);
  const [isInspectorOpen, setIsInspectorOpen] = useState(false);

  const selectedBranch = branches.find((branch) => branch.id === selectedBranchId) ?? branches[0];

  function handleSelectBranch(branchId: string) {
    setSelectedBranchId(branchId);
  }

  function handleSelectModel(modelId: string) {
    if (!selectedBranch || selectedBranch.modelId === modelId) {
      return;
    }

    const existingBranch = branches.find(
      (branch) => branch.parentId === selectedBranch.id && branch.modelId === modelId
    );

    if (existingBranch) {
      setSelectedBranchId(existingBranch.id);
      return;
    }

    const model = studioModels.find((item) => item.id === modelId);

    if (!model) {
      return;
    }

    const derivedBranch = buildDerivedBranch(selectedBranch, model);

    setBranches((currentBranches) => [...currentBranches, derivedBranch]);
    setSelectedBranchId(derivedBranch.id);
  }

  function handleParametersChange(nextParameters: StudioParameters) {
    setBranches((currentBranches) =>
      currentBranches.map((branch) =>
        branch.id === selectedBranchId
          ? {
              ...branch,
              parameters: nextParameters
            }
          : branch
      )
    );
  }

  return (
    <main className={styles.page}>
      <div className={styles.shell}>
        <header className={styles.hero}>
          <div className={styles.heroTop}>
            <div>
              <div className={styles.brand}>Branch-first Studio</div>
              <h1 className={styles.title}>分支工作区</h1>
              <p className={styles.subtitle}>把模型切换、提示词调优和上下文比较放到同一个工作台里，每次切换都留下可回溯的分支。</p>
            </div>
            <div className={styles.status}>
              <div className={styles.statusLabel}>当前分支</div>
              <div className={styles.statusValue} aria-label="当前分支">
                {selectedBranch.title}
              </div>
            </div>
          </div>
        </header>

        <section
          aria-label="工作区布局"
          className={[
            styles.workspace,
            isInspectorOpen ? styles.workspaceWithInspector : ''
          ].join(' ').trim()}
        >
          <aside className={[styles.rail, styles.surface].join(' ').trim()}>
            <ThreadMap
              branches={branches}
              selectedBranchId={selectedBranch.id}
              onSelectBranch={handleSelectBranch}
            />
          </aside>

          <section className={[styles.surface, styles.surfaceDense].join(' ').trim()}>
            <ChatPanel
              branch={selectedBranch}
              models={studioModels}
              onSelectModel={handleSelectModel}
              onOpenPromptTuning={() => setIsInspectorOpen(true)}
            />
          </section>

          {isInspectorOpen ? (
            <div className={[styles.surface, styles.inspectorRail].join(' ').trim()}>
              <PromptTuningDrawer
                isOpen={isInspectorOpen}
                parameters={selectedBranch.parameters}
                onClose={() => setIsInspectorOpen(false)}
                onChange={handleParametersChange}
              />
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
