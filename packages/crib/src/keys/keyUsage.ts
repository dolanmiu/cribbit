import type { SpendEntry } from "../spending/ledger";
import { type AgentKey, amountWords, type QuotaUnit, quotaUnitOf } from "./agentKeys";

/** The share of a quota past which its person is warned, while there's time to do something. */
const nearlyShare = 0.8;

/** How far through its quota a key is. */
export type KeyUsage = {
  /** What it has been used for this month, in `unit`. */
  readonly used: number;
  readonly unit: QuotaUnit;
  /** How much of its quota that is, where 1 is all of it, or `null` with none set. */
  readonly share: number | null;
  readonly standing: "fine" | "nearly" | "spent";
  /** How many calls with it didn't say what they used, so `used` is short by them. */
  readonly unsaid: number;
};

const usedIn = (unit: QuotaUnit, { spent }: SpendEntry): number | null =>
  unit === "tokens" ? spent.tokens : spent.cost?.currency === unit ? spent.cost.amount : null;

/** What `key` has been used for, going by `entries`, a month's calls on this computer. */
export const usageOf = (key: AgentKey, entries: readonly SpendEntry[]): KeyUsage => {
  const unit = key.quota?.unit ?? quotaUnitOf(key.agent) ?? "tokens";
  const said = entries
    .filter((entry) => entry.key?.id === key.id)
    .map((entry) => usedIn(unit, entry));
  const used = said.reduce<number>((sum, amount) => sum + (amount ?? 0), 0);
  const share = key.quota === null ? null : used / key.quota.limit;

  return {
    used,
    unit,
    share,
    standing: share === null || share < nearlyShare ? "fine" : share < 1 ? "nearly" : "spent",
    unsaid: said.filter((amount) => amount === null).length,
  };
};

/** A share of a quota, rounded down so it never says 100% while some is left. */
export const shareWords = (share: number): string => `${Math.floor(share * 100)}%`;

/** How far through its quota a key is, as one phrase: "$12.40 of $20.00, 62%". */
export const usageWords = ({ quota }: AgentKey, { used, unit, share }: KeyUsage): string =>
  quota === null || share === null
    ? `${amountWords(used, unit)}, no quota`
    : `${amountWords(used, unit)} of ${amountWords(quota.limit, unit)}, ${shareWords(share)}`;
