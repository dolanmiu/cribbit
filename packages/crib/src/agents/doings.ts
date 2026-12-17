import { type AgentActivity, runnerSettings } from "@cribbit/models";

import { paced } from "./paced";

/** What the agent is doing, and the piece it's doing it at through the crib's tools, if any. */
export type Doing = { readonly activity: AgentActivity | null; readonly workingAt: string | null };

/** Doing nothing in particular anywhere, as every change of status leaves a critter. */
const nothingDoing: Doing = { activity: null, workingAt: null };

const sameDoing = (one: Doing, other: Doing): boolean =>
  one.activity === other.activity && one.workingAt === other.workingAt;

/**
 * What a critter's agent is doing, and where, for the meadow to show. It
 * goes to `send` no more often than the crib allows, since an agent can take
 * many steps a second. A step of the agent's own takes the critter from the
 * piece it was at, while thinking keeps it there, and a status change clears
 * it all, so the next step is news again.
 */
export const keepDoings = (send: (next: Doing) => void) => {
  let doing = nothingDoing;
  const doings = paced<Doing>(runnerSettings.activityEverySeconds * 1000, send, sameDoing);
  const offer = (next: Doing): void => {
    doing = next;
    doings.offer(next);
  };

  return {
    /** The agent takes a step of `activity`. */
    act: (activity: AgentActivity): void =>
      offer({ activity, workingAt: activity === "thinking" ? doing.workingAt : null }),
    /** The agent works at the piece `furnitureId` through the crib's tools. */
    visit: (furnitureId: string): void => offer({ ...doing, workingAt: furnitureId }),
    /** Forgets what the agent was doing, sending nothing still waiting. */
    reset: (): void => {
      doings.reset();
      doing = nothingDoing;
    },
  };
};
