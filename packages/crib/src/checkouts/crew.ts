import { critterSpecies, limits } from "@punktown/models";

import type { RunningCrib } from "../runningCrib";
import type { CheckoutCritter } from "./checkoutCritter";

/**
 * One of the critters living in a checkout. A checkout with a crew runs
 * several tasks at once: its own critter works in the checkout itself, and
 * each crewmate does each of its tasks in a git worktree of its own, so no
 * two agents edit the same files.
 */
export type Crewmate = CheckoutCritter & {
  readonly id: string;
  /** Whether it works in the checkout itself, as the checkout's own critter does. */
  readonly inCheckout: boolean;
};

/** The most critters one checkout houses: each is an agent at work on the computer at once. */
export const largestCrew = 8;

/**
 * The crew of `size` that lives in the checkout: its own critter first, under
 * its home, then each crewmate under the home and a number, named and given a
 * species the same way every time, so a crew run again finds the same critters.
 */
export const crewOf = (checkout: CheckoutCritter, size: number): Crewmate[] => {
  const first = critterSpecies.indexOf(checkout.species);

  return Array.from({ length: size }, (_, at) =>
    at === 0
      ? { ...checkout, id: checkout.home, inCheckout: true }
      : {
          id: `${checkout.home}-${at + 1}`,
          home: checkout.home,
          name: `${checkout.name.slice(0, limits.name - 3)} ${at + 1}`,
          species: critterSpecies[(first + at) % critterSpecies.length],
          inCheckout: false,
        },
  );
};

/**
 * The crewmate with the least work in hand or waiting, the earliest on a
 * tie, for work given to the checkout rather than to one of its critters.
 */
export const leastBusy = (
  crib: Pick<RunningCrib, "tasks">,
  crew: readonly Crewmate[],
): Crewmate => {
  const openWork = (critterId: string): number =>
    crib.tasks.filter(
      (task) => task.critterId === critterId && task.state !== "done" && task.state !== "failed",
    ).length;

  return crew.reduce((best, crewmate) =>
    openWork(crewmate.id) < openWork(best.id) ? crewmate : best,
  );
};
