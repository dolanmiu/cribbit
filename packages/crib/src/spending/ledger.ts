import type { TaskSpend } from "@punktown/models";

/**
 * What a critter's agent was called for. Its tasks are the work it's given;
 * the rest are the small calls it makes beside them, which nobody asked for
 * by name, so what they cost is the easiest to miss.
 */
export type CallKind = "task" | "ownTime" | "answer" | "hire" | "schedule";

/** One call of an agent on this computer, and what it cost. */
export type SpendEntry = {
  /** When the call ended, which is when its agent said what it cost. */
  readonly atMs: number;
  readonly cribId: string;
  readonly critterId: string;
  /** The critter's name then, so it reads without opening its crib. */
  readonly critter: string;
  /** Which agent PunkTown knows it as, or `null` for one of the person's own. */
  readonly agent: string | null;
  readonly kind: CallKind;
  /** Which of the person's keys paid, or `null` where the agent signed in by itself. */
  readonly key: { readonly id: string; readonly name: string } | null;
  readonly spent: TaskSpend;
};

/**
 * What every agent on this computer has cost, call by call, whichever
 * terminal, desktop app or crib it ran for. It's kept here and never in the
 * crib: it's the person's own bill, which their household has no part in.
 */
export type SpendLedger = {
  readonly add: (entry: SpendEntry) => Promise<void>;
  /** Every call that ended in `month`, such as `2026-12`, oldest first. */
  readonly read: (month: string) => Promise<SpendEntry[]>;
};

/** How a runner keeps the ledger's text, a file of lines for each month. */
export type LedgerFiles = {
  /** Adds one line to the month's file, whole, whoever else is adding to it. */
  readonly append: (month: string, line: string) => Promise<void>;
  /** The month's file, or `null` if nothing was kept that month. */
  readonly read: (month: string) => Promise<string | null>;
};

/**
 * The month `atMs` falls in, such as `2026-12`. It's the month in UTC, so
 * every runner on the computer agrees on it, wherever its person travels.
 */
export const monthOf = (atMs: number): string => new Date(atMs).toISOString().slice(0, 7);

/** Whether `text` names a month as the ledger does, which also makes it safe in a file's name. */
export const isMonth = (text: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(text);

/** A month as people say it: "December 2026". */
export const monthWords = (month: string): string =>
  new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isAmount = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

const isSpend = (value: unknown): value is TaskSpend =>
  isObject(value) &&
  isAmount(value.seconds) &&
  (value.tokens === null || isAmount(value.tokens)) &&
  (value.cost === null ||
    (isObject(value.cost) &&
      isAmount(value.cost.amount) &&
      typeof value.cost.currency === "string"));

const isKey = (value: unknown): value is SpendEntry["key"] =>
  value === null ||
  (isObject(value) && typeof value.id === "string" && typeof value.name === "string");

const isEntry = (value: unknown): value is SpendEntry =>
  isObject(value) &&
  isAmount(value.atMs) &&
  [value.cribId, value.critterId, value.critter, value.kind].every(
    (text) => typeof text === "string",
  ) &&
  (value.agent === null || typeof value.agent === "string") &&
  isKey(value.key) &&
  isSpend(value.spent);

/** The entry on a line, or nothing for a line cut short, as by a computer that lost power. */
const entryOn = (line: string): SpendEntry[] => {
  try {
    const written: unknown = JSON.parse(line);
    // Calls written down before keys could be added say nothing of one.
    const entry: unknown = isObject(written) ? { key: null, ...written } : written;

    return isEntry(entry) ? [entry] : [];
  } catch {
    return [];
  }
};

/**
 * The ledger kept in `files`, a line to a call. Runners only ever add lines,
 * so several on one computer can keep the same ledger without waiting for
 * each other or losing one another's calls.
 */
export const ledgerIn = (files: LedgerFiles): SpendLedger => ({
  add: (entry) => files.append(monthOf(entry.atMs), JSON.stringify(entry)),
  read: async (month) => ((await files.read(month)) ?? "").split("\n").flatMap(entryOn),
});
