import type { SpendCost } from "@cribbit/models";

/** What an agent says its work cost, as far as it says: `null` for what it doesn't. */
export type AgentSpend = {
  readonly tokens: number | null;
  readonly cost: SpendCost | null;
};

/** What an agent's answer to a prompt may say of the turn's tokens (ACP's `usage`). */
type TurnAnswer = { readonly usage?: { readonly totalTokens?: unknown } | null };

/**
 * Keeps what an agent says its work cost as it goes. Each turn's tokens come
 * once, with the agent's answer to that turn's prompt, so they add up; the
 * session's cost comes as a running total in its `usage_update`s, so the
 * last one stands. Each task is a session of its own, so neither counts
 * another task's work, even a try at the same work.
 */
export const keepSpending = () => {
  let tokens: number | null = null;
  let cost: SpendCost | null = null;

  return {
    answered: (answer: unknown): void => {
      const used = (answer as TurnAnswer).usage?.totalTokens;

      if (typeof used === "number" && Number.isFinite(used) && used >= 0) {
        tokens = (tokens ?? 0) + Math.round(used);
      }
    },
    costs: (running: SpendCost | null | undefined): void => {
      if (running != null && Number.isFinite(running.amount) && running.amount >= 0) {
        cost = { amount: running.amount, currency: running.currency };
      }
    },
    spent: (): AgentSpend => ({ tokens, cost }),
  };
};
