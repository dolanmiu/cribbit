import type { McpServer } from "@agentclientprotocol/sdk";

import type { AgentActivity, PermissionAnswer } from "@cribbit/models";

/** What an agent asks the person before it acts, and the answers it offers. */
export type PermissionQuestion = {
  /** What the agent wants to do, as the agent puts it. */
  readonly action: string;
  /** Whether the agent offers to stop asking about this for the rest of the task. */
  readonly canAlways: boolean;
};

export type { PermissionAnswer } from "@cribbit/models";

/**
 * One task for an agent to work through in a checkout. Any kind of agent runs
 * it the same way, so the rest of the terminal never knows which one it is.
 */
export type AgentTask = {
  readonly prompt: string;
  readonly cwd: string;
  /** Tools the agent is given for the task, such as the crib's own. */
  readonly mcpServers: readonly McpServer[];
  /** Aborts the task, as leaving the terminal or losing the critter does. */
  readonly signal: AbortSignal;
  /** Asks the person, and waits for their answer. */
  readonly ask: (question: PermissionQuestion) => Promise<PermissionAnswer>;
  /** Tells the person what the agent is doing, one line at a time. */
  readonly report: (line: string) => void;
  /** Tells the meadow what kind of step the agent is taking, so its critter can show it. */
  readonly act: (activity: AgentActivity) => void;
};

/** How a task ended, said the way the terminal shows it. */
export type AgentOutcome = {
  readonly ok: boolean;
  readonly summary: string;
  /**
   * Everything the agent said after its last step, as it said it, when it
   * finished: a chat line is all of it, where a task's summary is cut short
   * and says "Done." for silence.
   */
  readonly said?: string;
};
