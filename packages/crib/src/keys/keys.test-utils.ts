import type { SpendEntry } from "../spending/ledger";
import type { AgentKey } from "./agentKeys";

/** A Claude key with $20 a month to spend, unless told otherwise. */
export const keyWith = (over: Partial<AgentKey> = {}): AgentKey => ({
  id: "work",
  name: "Work",
  agent: "claude",
  quota: { limit: 20, unit: "USD" },
  ...over,
});

/** A call `key` paid `dollars` for, or that never said what it cost. */
export const paidBy = (
  key: AgentKey | null,
  dollars: number | null,
  tokens: number | null = null,
): SpendEntry => ({
  atMs: Date.UTC(2026, 11, 20),
  cribId: "crib-1",
  critterId: "pip",
  critter: "Pip",
  agent: key?.agent ?? "claude",
  kind: "task",
  key: key === null ? null : { id: key.id, name: key.name },
  spent: {
    seconds: 60,
    tokens,
    cost: dollars === null ? null : { amount: dollars, currency: "USD" },
  },
});
