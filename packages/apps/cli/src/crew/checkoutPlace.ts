import {
  checkoutPlaceOf as sharedCheckoutPlaceOf,
  type CheckpointMachine,
  checkpointsIn,
  type Workplaces,
} from "@punktown/crib/agents";

import { terminalMachine } from "./terminalMachine";

/**
 * The checkout itself, as the place its own critter does each task, measured
 * with git as every runner measures it (`checkoutPlaceOf` in
 * `@punktown/crib/agents`), with checkpoints kept around each task, so its
 * changes can be taken back (`undoIn`).
 */
export const checkoutPlaceOf = (
  checkout: string,
  machine: CheckpointMachine = terminalMachine,
): Workplaces => sharedCheckoutPlaceOf(checkout, machine.git, checkpointsIn(checkout, machine));
