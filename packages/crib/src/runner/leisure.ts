import { isWaiting } from "../orders/order";
import type { RunningCrib } from "../runningCrib";
import { nextTask, onBreak, strandedTasks } from "./taskQueue";

/**
 * Whether a critter with an agent has nothing to do at `nowMs`: no work it
 * could take up, no need it's away seeing to and nowhere it's been sent. What
 * it does then is up to it. Nothing is, while the clock is paused, since
 * nobody in the meadow gets on with anything.
 */
export const isAtLeisure = (crib: RunningCrib, critterId: string, nowMs: number): boolean => {
  const critter = crib.critters.find(({ id }) => id === critterId);

  return (
    critter !== undefined &&
    critter.home !== null &&
    critter.status === "complete" &&
    crib.clock.speed !== "pause" &&
    !isWaiting(critter.order) &&
    onBreak(crib, critterId, nowMs) === null &&
    nextTask(crib, critterId) === null &&
    strandedTasks(crib, critterId, null).length === 0
  );
};
