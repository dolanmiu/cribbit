import type { McpServer } from "@agentclientprotocol/sdk";

import type { AgentOutcome } from "./agentTask";

/**
 * Where an agent does one task: a git worktree of its own, so several agents
 * can work on one checkout at once, or the checkout itself, measured so the
 * task's report can say what git shows it did.
 */
export type Workplace = {
  readonly cwd: string;
  /** What the agent is told of where it works, ahead of the task; empty when there's nothing to tell. */
  readonly brief: string;
  /**
   * Tidies the place away once the task is over, and says where its work
   * was left, for whoever looks it over; `null` when it left nothing.
   */
  readonly leave: () => Promise<string | null>;
};

/** Makes the place an agent does a task in, from the task's id and title. */
export type Workplaces = (task: {
  readonly id: string;
  readonly title: string;
}) => Promise<Workplace>;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Runs a task's agent where the task is done, with the tools it gets, then
 * tidies the place away. The agent starts at once when the tools are to hand
 * and it works in the checkout, waiting only on a sign-in to refresh or a
 * place to work. An agent that fails to start fails its task, as does a
 * place that couldn't be made, which leaves nothing behind.
 */
export const workIn = async (
  place: Promise<Workplace> | null,
  servers: readonly McpServer[] | Promise<readonly McpServer[]>,
  start: (mcpServers: readonly McpServer[], place: Workplace | null) => Promise<AgentOutcome>,
): Promise<{ readonly outcome: AgentOutcome; readonly left: string | null }> => {
  const outcome = await (
    servers instanceof Promise || place !== null
      ? Promise.all([servers, place]).then(([given, at]) => start(given, at))
      : start(servers, null)
  ).catch((error: unknown): AgentOutcome => ({ ok: false, summary: messageOf(error) }));
  const left =
    place === null
      ? null
      : await place.then(
          (at) =>
            at
              .leave()
              .catch((error: unknown) => `Its workplace wasn't tidied away: ${messageOf(error)}`),
          (): null => null,
        );

  return { outcome, left };
};
