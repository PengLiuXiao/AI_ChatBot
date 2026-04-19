import type { StudioBranch, StudioModel } from './workspace-types';

type SanitizeWorkspaceStateInput = {
  branches: StudioBranch[];
  models: StudioModel[];
  selectedBranchId: string | null;
};

type SanitizedWorkspaceState = {
  branches: StudioBranch[];
  selectedBranchId: string | null;
};

export function sanitizeWorkspaceState({
  branches,
  models,
  selectedBranchId
}: SanitizeWorkspaceStateInput): SanitizedWorkspaceState {
  const availableModelIds = new Set(models.map((model) => model.id));
  const nextBranches = branches.filter((branch) => availableModelIds.has(branch.modelId));
  const nextSelectedBranchId = nextBranches.some((branch) => branch.id === selectedBranchId)
    ? selectedBranchId
    : (nextBranches[0]?.id ?? null);

  return {
    branches: nextBranches,
    selectedBranchId: nextSelectedBranchId
  };
}
