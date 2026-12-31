import type { AgentStatus } from "@punktown/models";

/**
 * Keeps status values portable so app surfaces can render the same agent state
 * without depending on browser or terminal-specific presentation code. The
 * statuses themselves are stored values, so `@punktown/models` owns them.
 */
export type { AgentStatus };

/**
 * Provides the smallest shared view of an agent needed by each presentation
 * layer while leaving app-specific details at the edges.
 */
export type AgentSummary = {
  id: string;
  name: string;
  status: AgentStatus;
};
