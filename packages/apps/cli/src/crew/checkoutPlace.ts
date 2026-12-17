import {
  checkoutPlaceOf as sharedCheckoutPlaceOf,
  type Git,
  type Workplaces,
} from "@cribbit/crib/agents";

import { keepCheckpoint } from "./checkpoints";
import { git } from "./terminalMachine";

/**
 * The checkout itself, as the place its own critter does each task, measured
 * with git as every runner measures it (`checkoutPlaceOf` in
 * `@cribbit/crib/agents`). The terminal also keeps checkpoints of the
 * checkout around each task, so its changes can be taken back (`undoIn`).
 */
export const checkoutPlaceOf = (checkout: string, runGit: Git = git): Workplaces =>
  sharedCheckoutPlaceOf(checkout, runGit, (taskId, end) =>
    keepCheckpoint(checkout, taskId, end, runGit),
  );
