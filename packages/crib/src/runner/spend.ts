import type { SpendCost, TaskSpend } from "@punktown/models";

import type { AgentSpend } from "../agents/spending";
import type { QueuedTask } from "../runningCrib";

/**
 * What a task's work cost, as it ends: its time counted for every task, since
 * its runner watched it, and its tokens and cost only where its agent said.
 */
export const spentSince = (startedMs: number, said: AgentSpend | undefined): TaskSpend => ({
  seconds: Math.max(0, Math.round((Date.now() - startedMs) / 1000)),
  tokens: said?.tokens ?? null,
  cost: said?.cost ?? null,
});

/**
 * Costs added up, in the currency the first says, since two can't be added
 * together; `null` where nobody said any.
 */
export const addCosts = (said: readonly (SpendCost | null)[]): SpendCost | null => {
  const costs = said.filter((cost) => cost !== null);
  const currency = costs[0]?.currency;

  return currency === undefined
    ? null
    : {
        amount: costs
          .filter((cost) => cost.currency === currency)
          .reduce((sum, { amount }) => sum + amount, 0),
        currency,
      };
};

/** What two stretches of work on one task cost between them. */
export const addSpends = (before: TaskSpend, since: TaskSpend): TaskSpend => ({
  seconds: before.seconds + since.seconds,
  tokens:
    before.tokens === null && since.tokens === null
      ? null
      : (before.tokens ?? 0) + (since.tokens ?? 0),
  cost: addCosts([before.cost, since.cost]),
});

/** How long an agent worked, briefly: "under a minute", "12 min", "1 h 30 min". */
const timeWords = (seconds: number): string => {
  const minutes = Math.round(seconds / 60);

  if (minutes < 1) {
    return "under a minute";
  }

  const hours = Math.floor(minutes / 60);
  const left = minutes % 60;

  return hours === 0 ? `${minutes} min` : left === 0 ? `${hours} h` : `${hours} h ${left} min`;
};

/** A count of tokens as people read one at a glance: "830", "4.2k", "48k", "1.2M". */
export const tokenWords = (tokens: number): string => {
  const [scale, unit] = tokens >= 1e6 ? [1e6, "M"] : tokens >= 1e3 ? [1e3, "k"] : [1, ""];
  const scaled = tokens / scale;
  const shown = scale === 1 || scaled >= 10 ? Math.round(scaled) : Math.round(scaled * 10) / 10;

  return `${shown}${unit} tokens`;
};

/** A cost in its currency, or in the agent's own units where they aren't one, such as credits. */
export const costWords = ({ amount, currency }: SpendCost): string => {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
  } catch {
    return `${Math.round(amount * 100) / 100} ${currency}`;
  }
};

const inWords = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * What a task's work cost, as one phrase: "12 min, 48k tokens, and $0.84".
 * What the agent didn't say is left out, so time alone reads "12 min".
 */
export const spendWords = ({ seconds, tokens, cost }: TaskSpend): string =>
  inWords.format([
    timeWords(seconds),
    ...(tokens === null ? [] : [tokenWords(tokens)]),
    ...(cost === null ? [] : [costWords(cost)]),
  ]);

/** What some work has cost, added up. */
export type SpendTotal = {
  /** How many pieces of work it adds up. */
  readonly count: number;
  readonly seconds: number;
  /** Tokens across the work whose agents said, or `null` if none did. */
  readonly tokens: number | null;
  /** The cost in each currency the agents gave, since two can't be added together. */
  readonly costs: readonly SpendCost[];
};

/** What `spent` comes to, keeping each currency apart. */
export const addUp = (spent: readonly TaskSpend[]): SpendTotal => {
  const told = spent.flatMap(({ tokens }) => (tokens === null ? [] : [tokens]));
  const costs = new Map<string, number>();

  spent.forEach(({ cost }) => {
    if (cost !== null) {
      costs.set(cost.currency, (costs.get(cost.currency) ?? 0) + cost.amount);
    }
  });

  return {
    count: spent.length,
    seconds: spent.reduce((sum, { seconds }) => sum + seconds, 0),
    tokens: told.length === 0 ? null : told.reduce((sum, tokens) => sum + tokens, 0),
    costs: [...costs].map(([currency, amount]) => ({ amount, currency })),
  };
};

/**
 * What a critter's agents' work has cost, across every task of its that
 * says, so a household can spot an expensive critter as well as an
 * expensive task. Each try at some work is a task of its own, counted once.
 */
export const spendOf = (tasks: readonly QueuedTask[], critterId: string): SpendTotal =>
  addUp(
    tasks.flatMap((task) =>
      task.critterId === critterId && task.spent !== null ? [task.spent] : [],
    ),
  );

/** A total, as one phrase, counting its `noun`s: "3 tasks: 1 h 20 min, 210k tokens, and $3.10". */
export const totalWords = (
  { count, seconds, tokens, costs }: SpendTotal,
  noun: "task" | "call" = "task",
): string =>
  `${count} ${noun}${count === 1 ? "" : "s"}: ` +
  inWords.format([
    timeWords(seconds),
    ...(tokens === null ? [] : [tokenWords(tokens)]),
    ...costs.map(costWords),
  ]);
