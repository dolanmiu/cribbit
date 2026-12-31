import { z } from "zod";

import { limits, mostWaitedFor } from "@punktown/models";

import { knownAgents } from "../agents/knownAgents";
import type { Household } from "../firestore/householdStore";

/** The agents a task may ask for, by name, as an agent names them. */
export const agentIds = knownAgents.map(({ id }) => id).join(", ");

/** How many tasks may wait for a critter before agents stop adding to its queue. */
export const waitingAtMost = 20;

/** What an agent says of work it gives another critter, whichever tool it gives it with. */
export const taskAskFields = {
  after: z
    .array(z.string())
    .optional()
    .describe(
      `Up to ${mostWaitedFor} tasks it waits for, by the task_id you were given for each: ` +
        "it isn't started until each is done, whichever critter does it",
    ),
  agent: z
    .string()
    .optional()
    .describe(`The agent that does it, one of ${agentIds}; left out, the critter's own agent does`),
  scout: z
    .boolean()
    .optional()
    .describe("True for a question to look into, which its agent answers changing nothing"),
  pull_request: z
    .boolean()
    .optional()
    .describe("True to have the work pushed and opened as a pull request once it's done"),
} as const;

export type TaskAsk = {
  readonly title: string;
  readonly after?: readonly string[];
  readonly agent?: string;
  readonly scout?: boolean;
  readonly pull_request?: boolean;
};

/** Why nobody could be given `ask`, whoever it's for, in a sentence, or `null`. */
export const askProblem = ({
  title,
  after = [],
  agent,
  scout = false,
  pull_request = false,
}: TaskAsk): string | null => {
  const words = title.trim();

  if (words.length === 0 || words.length > limits.title) {
    return `Say what to do in 1 to ${limits.title} characters.`;
  }

  if (agent !== undefined && !knownAgents.some(({ id }) => id === agent)) {
    return `There's no agent called "${agent}". Name one of ${agentIds}.`;
  }

  if (scout && pull_request) {
    return "A scout task changes nothing, so it has no pull request to open.";
  }

  return new Set(after).size > mostWaitedFor
    ? `A task waits for at most ${mostWaitedFor} others.`
    : null;
};

/**
 * Why `critterId` can't take a task on that waits for `after`, as the
 * household stands, in a sentence, or `null` when it can.
 */
export const takerProblem = (
  { critters, tasks }: Household,
  critterId: string,
  after: readonly string[] = [],
): string | null => {
  const unknown = after.find((id) => !tasks.some((task) => task.id === id));

  if (unknown !== undefined) {
    return `No task has the id ${unknown}: name tasks by the task_id you were given.`;
  }

  const critter = critters.find(({ id }) => id === critterId);

  if (critter === undefined) {
    return `No critter has the id ${critterId}: list_critters lists them.`;
  }

  if (critter.home === null) {
    return `${critter.name} has no agent, so nobody would take the task up.`;
  }

  const waiting = tasks.filter((task) => task.critterId === critterId && task.state === "queued");

  return waiting.length >= waitingAtMost
    ? `${critter.name} already has ${waitingAtMost} tasks waiting: let it catch up first.`
    : null;
};

/** Where a task given to `critterId` goes: behind everything it already has. */
export const lastInQueue = ({ tasks }: Household, critterId: string): number =>
  Math.max(-1, ...tasks.filter((task) => task.critterId === critterId).map(({ order }) => order)) +
  1;
