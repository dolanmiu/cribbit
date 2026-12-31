import { knownAgents } from "../agents/knownAgents";
import { costWords, tokenWords } from "../runner/spend";

/** What an agent says of its spending, which a quota for its keys is kept in. */
export type QuotaUnit = "USD" | "tokens";

/** The most a key may be used for in a month. */
export type Quota = { readonly limit: number; readonly unit: QuotaUnit };

/**
 * An API key someone added on this computer for its agents to use, without
 * the key itself: only what starts an agent ever reads that. The list's
 * order is the order they're used in, each until its quota is gone.
 */
export type AgentKey = {
  readonly id: string;
  /** What its person calls it, such as "Work". */
  readonly name: string;
  /** Which agent it's for, as PunkTown knows it. */
  readonly agent: string;
  /** The most it may be used for in a month, or `null` for as much as it takes. */
  readonly quota: Quota | null;
};

/**
 * The API keys kept on this computer, shared by its terminals and the
 * desktop app. The keys themselves go in and never come out.
 */
export type KeyStore = {
  readonly list: () => Promise<readonly AgentKey[]>;
  /**
   * Keeps `keys`, in that order, in place of the last list, forgetting any
   * left out. `secrets` holds the key itself for each new one, by its id.
   */
  readonly save: (
    keys: readonly AgentKey[],
    secrets?: Readonly<Record<string, string>>,
  ) => Promise<void>;
};

/** The longest name a key may have, which is plenty to tell a few apart. */
export const longestKeyName = 40;

const units: readonly unknown[] = ["USD", "tokens"] satisfies QuotaUnit[];

const isQuota = (value: unknown): value is Quota =>
  typeof value === "object" &&
  value !== null &&
  "limit" in value &&
  typeof value.limit === "number" &&
  Number.isFinite(value.limit) &&
  value.limit > 0 &&
  "unit" in value &&
  units.includes(value.unit);

/**
 * The key `value` describes, without anything else it holds. Throws for
 * anything that isn't one: a quota that couldn't be read is no reason to
 * spend without it.
 */
export const agentKeyFrom = (value: unknown): AgentKey => {
  const { id, name, agent, quota } = (value ?? {}) as Partial<Record<keyof AgentKey, unknown>>;

  if (
    typeof id !== "string" ||
    // It names a folder of the key's own, so it can be nothing that names another.
    !/^[a-z0-9-]+$/i.test(id) ||
    typeof name !== "string" ||
    typeof agent !== "string" ||
    (quota !== null && !isQuota(quota))
  ) {
    throw new Error("This computer's list of API keys can't be read.");
  }

  return { id, name, agent, quota };
};

/** The agents a key can be added for: those that can be told to use it, and say what they spend. */
export const keyedAgents = knownAgents.filter(({ takesKey }) => takesKey !== null);

/** What a quota for `agent`'s keys is kept in, or `null` for one no key can be added for. */
export const quotaUnitOf = (agent: string): QuotaUnit | null =>
  knownAgents.find(({ id }) => id === agent)?.takesKey?.countsIn ?? null;

const scales: Readonly<Record<string, number>> = { "": 1, k: 1e3, m: 1e6, b: 1e9 };

/**
 * The quota someone wrote, for an agent that counts in `unit`: "20" or
 * "$20" in dollars, "500k" or "5M" in tokens. Nothing for anything else.
 */
export const quotaFrom = (text: string, unit: QuotaUnit): Quota | null => {
  const written = text.trim().replaceAll(",", "").toLowerCase();
  const found =
    unit === "USD"
      ? /^\$?(\d+(?:\.\d{1,2})?)()$/.exec(written)
      : /^(\d+(?:\.\d+)?)([kmb]?)(?: tokens)?$/.exec(written);

  if (found === null) {
    return null;
  }

  const limit = Number(found[1]) * scales[found[2]];
  const quota = { limit: unit === "tokens" ? Math.round(limit) : limit, unit };

  return isQuota(quota) ? quota : null;
};

/** An amount in a quota's unit: "$12.40", "1.2M tokens". */
export const amountWords = (amount: number, unit: QuotaUnit): string =>
  unit === "USD" ? costWords({ amount, currency: "USD" }) : tokenWords(amount);

/** The key called `name`, whatever its case. */
export const keyNamed = (keys: readonly AgentKey[], name: string): AgentKey | null =>
  keys.find((key) => key.name.toLowerCase() === name.trim().toLowerCase()) ?? null;

/** Why a key can't be called `name`, or `null` if it can. */
export const whyNotNamed = (keys: readonly AgentKey[], name: string): string | null =>
  name.trim() === ""
    ? "Give the key a name, to tell it from your others."
    : name.trim().length > longestKeyName
      ? `Keep the name to ${longestKeyName} characters.`
      : keyNamed(keys, name) === null
        ? null
        : `There's already a key called “${name.trim()}”.`;

/** Why `secret` can't be an API key, or `null` if it could be. */
export const whyNotSecret = (secret: string): string | null =>
  secret.trim() === ""
    ? "Paste the API key."
    : /\s/.test(secret.trim())
      ? "That has a space in it, so it isn't an API key."
      : null;

/** `keys` with the one with `id` used before any other. */
export const usedFirst = (keys: readonly AgentKey[], id: string): AgentKey[] => [
  ...keys.filter((key) => key.id === id),
  ...keys.filter((key) => key.id !== id),
];

/** `keys` with the quota of the one with `id` changed. */
export const withQuota = (keys: readonly AgentKey[], id: string, quota: Quota | null): AgentKey[] =>
  keys.map((key) => (key.id === id ? { ...key, quota } : key));
