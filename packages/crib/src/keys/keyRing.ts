import { agentStartedBy } from "../agents/knownAgents";
import { monthOf, monthWords, type SpendLedger } from "../spending/ledger";
import type { AgentKey, KeyStore } from "./agentKeys";
import { usageOf } from "./keyUsage";

/** What an agent's next call is to use. */
export type KeyChoice =
  /** No key was added for it, so it signs in however its person set it up. */
  | { readonly kind: "own" }
  | { readonly kind: "key"; readonly key: AgentKey }
  /** Every key added for it has used its quota, so it isn't to start. */
  | { readonly kind: "spent"; readonly why: string };

/** This computer's API keys, each used until its quota for the month is gone. */
export type KeyRing = {
  /** The key the agent `launch` starts is to use now. */
  readonly choose: (launch: readonly string[]) => Promise<KeyChoice>;
  /** What to tell the person of a key just used, once it's near its quota or past it. */
  readonly warning: (key: AgentKey) => Promise<string | null>;
};

/**
 * Chooses among the keys in `store` by what `ledger` says each was used for
 * this month, reading both afresh each time, so a quota changed or a call
 * made anywhere on this computer counts at once. An agent with keys added
 * never falls back to its person's own sign-in once they're spent: that
 * would spend money the quota was there to save. Neither does one whose keys
 * can't be read, so a choice that can't be made rejects.
 *
 * What a call costs is known only as it ends, so a quota stops the next call
 * and not one under way: it can be overshot by whatever was running.
 */
export const keyRing = (
  store: Pick<KeyStore, "list">,
  ledger: Pick<SpendLedger, "read">,
  now: () => number = Date.now,
): KeyRing => ({
  choose: async (launch) => {
    const agent = agentStartedBy(launch);
    const keys = agent === null ? [] : (await store.list()).filter((key) => key.agent === agent.id);

    if (agent === null || keys.length === 0) {
      return { kind: "own" };
    }

    const month = monthOf(now());
    const entries = await ledger.read(month);
    const key = keys.find((each) => usageOf(each, entries).standing !== "spent");

    return key === undefined
      ? {
          kind: "spent",
          why:
            keys.length === 1
              ? `“${keys[0].name}” has used its quota for ${monthWords(month)}.`
              : `Every ${agent.label} key has used its quota for ${monthWords(month)}.`,
        }
      : { kind: "key", key };
  },
  warning: async (key) => {
    const month = monthOf(now());
    const latest = (await store.list()).find(({ id }) => id === key.id);

    if (latest === undefined) {
      return null;
    }

    const { standing } = usageOf(latest, await ledger.read(month));
    const quota = `quota for ${monthWords(month)}`;

    return {
      fine: null,
      nearly: `“${latest.name}” has used over 80% of its ${quota}.`,
      spent: `“${latest.name}” has used up its ${quota}.`,
    }[standing];
  },
});
