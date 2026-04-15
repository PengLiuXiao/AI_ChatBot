export type ParameterSnapshot = {
  systemPrompt: string;
  temperature: number;
  topP: number;
  maxTokens: number;
};

export function mergeParameters(
  defaults: ParameterSnapshot,
  overrides: Partial<ParameterSnapshot>
): ParameterSnapshot {
  return {
    systemPrompt: overrides.systemPrompt ?? defaults.systemPrompt,
    temperature: overrides.temperature ?? defaults.temperature,
    topP: overrides.topP ?? defaults.topP,
    maxTokens: overrides.maxTokens ?? defaults.maxTokens
  };
}
