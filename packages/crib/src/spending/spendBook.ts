import { knownAgents } from "../agents/knownAgents";
import { addUp, type SpendTotal } from "../runner/spend";
import type { CallKind, SpendEntry } from "./ledger";

/** What one agent, critter or kind of call has cost. */
export type SpendLine = {
  readonly id: string;
  readonly name: string;
  readonly total: SpendTotal;
};

/** Some calls added up, whole and split each way someone might look for where it went. */
export type SpendBook = {
  readonly total: SpendTotal;
  /** How many calls said nothing of what they cost, as when an agent crashed. */
  readonly unsaid: number;
  /** How many calls said their tokens but no price, as some agents' always do. */
  readonly unpriced: number;
  readonly byAgent: readonly SpendLine[];
  readonly byCritter: readonly SpendLine[];
  readonly byKind: readonly SpendLine[];
  /** By which key paid. The calls that used none are one line, for the agents' own sign-ins. */
  readonly byKey: readonly SpendLine[];
};

/** What each kind of call is called where people read of it. */
const kindNames: Readonly<Record<CallKind, string>> = {
  task: "Tasks",
  ownTime: "Their own time and chats",
  answer: "Answering other critters",
  hire: "Deciding on jobs",
  schedule: "Working out schedules",
};

const costOf = ({ costs }: SpendTotal): number => costs[0]?.amount ?? 0;

/** The dearest first: by cost, then by tokens for agents that say no cost, then by time. */
const dearestFirst = (a: SpendLine, b: SpendLine): number =>
  costOf(b.total) - costOf(a.total) ||
  (b.total.tokens ?? 0) - (a.total.tokens ?? 0) ||
  b.total.seconds - a.total.seconds;

const split = (
  entries: readonly SpendEntry[],
  idOf: (entry: SpendEntry) => string,
  nameOf: (latest: SpendEntry) => string,
): SpendLine[] => {
  const groups = new Map<string, SpendEntry[]>();

  entries.forEach((entry) => {
    const id = idOf(entry);

    groups.set(id, [...(groups.get(id) ?? []), entry]);
  });

  return [...groups]
    .map(([id, own]) => ({
      id,
      // A critter renamed since goes by its latest name.
      name: nameOf(own[own.length - 1]),
      total: addUp(own.map(({ spent }) => spent)),
    }))
    .sort(dearestFirst);
};

/** Adds up what some calls cost, and where it went, the dearest first. */
export const spendBook = (entries: readonly SpendEntry[]): SpendBook => ({
  total: addUp(entries.map(({ spent }) => spent)),
  unsaid: entries.filter(({ spent }) => spent.tokens === null && spent.cost === null).length,
  unpriced: entries.filter(({ spent }) => spent.tokens !== null && spent.cost === null).length,
  byAgent: split(
    entries,
    ({ agent }) => agent ?? "own",
    ({ agent }) => knownAgents.find(({ id }) => id === agent)?.label ?? agent ?? "Your own agent",
  ),
  byCritter: split(
    entries,
    ({ critterId }) => critterId,
    ({ critter }) => critter,
  ),
  byKind: split(
    entries,
    ({ kind }) => kind,
    ({ kind }) => kindNames[kind] ?? "Something else",
  ),
  byKey: split(
    entries,
    ({ key }) => key?.id ?? "none",
    ({ key }) => key?.name ?? "No key added here",
  ),
});

const callWords = (count: number): string => `${count} ${count === 1 ? "call" : "calls"}`;

/** What a book's total leaves out, a line for each, so it never reads as more complete than it is. */
export const gapWords = ({
  unsaid,
  unpriced,
}: Pick<SpendBook, "unsaid" | "unpriced">): string[] => [
  ...(unpriced === 0
    ? []
    : [`${callWords(unpriced)} gave tokens but no price, so the money leaves them out.`]),
  ...(unsaid === 0 ? [] : [`${callWords(unsaid)} said nothing of the cost.`]),
];
