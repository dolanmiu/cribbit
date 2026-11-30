/**
 * Keeps status values portable so app surfaces can render the same agent state
 * without depending on browser or terminal-specific presentation code.
 */
export type AgentStatus = "working" | "blocked" | "complete";

/**
 * Provides the smallest shared view of an agent needed by each presentation
 * layer while leaving app-specific details at the edges.
 */
export interface AgentSummary {
  id: string;
  name: string;
  status: AgentStatus;
}
