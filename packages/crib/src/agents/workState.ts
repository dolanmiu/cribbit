import type { NeedKind } from "@punktown/models";

import type { PermissionQuestion } from "./agentTask";
import type { AgentChoice } from "./knownAgents";

/** What the checkout's agent is up to, which the terminal shows under its critter. */
export type WorkState = {
  readonly agent: AgentChoice;
  readonly task: { readonly id: string; readonly title: string } | null;
  /** The last few things the agent did, oldest first. */
  readonly activity: readonly string[];
  /** What the agent is waiting for the person to allow, if anything. */
  readonly question: PermissionQuestion | null;
  /** The need the critter is away seeing to before it takes up its next task, if any. */
  readonly onBreak: NeedKind | null;
};

/** A runner with nothing yet to show. */
export const idleWork = (agent: AgentChoice): WorkState => {
  return { agent, task: null, activity: [], question: null, onBreak: null };
};
