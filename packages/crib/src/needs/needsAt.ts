import type { AgentStatus, StoredNeeds } from "@cribbit/models";

import type { CritterNeeds } from "./needs";
import { type Breaks, passMinute } from "./passMinute";

/**
 * A critter's needs at `minute`, lived through minute by minute from where they
 * were stored. The simulation is deterministic, so every player who replays the
 * same snapshot to the same minute sees the same needs.
 */
export const needsAt = (
  stored: StoredNeeds,
  status: AgentStatus,
  minute: number,
  breaks: Breaks,
): CritterNeeds => {
  let needs: CritterNeeds = { levels: stored.levels, tending: stored.tending };

  for (let at = stored.minute; at < minute; at += 1) {
    needs = passMinute(needs, status, breaks);
  }

  return needs;
};
