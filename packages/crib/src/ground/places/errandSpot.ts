import type { AgentErrand } from "@punktown/models";

import { onStorey, type Spot, storeyOf } from "../town/storeys";

/** Where an errand has its critter stand, as it's stored: the storey beside the spot, and unsaid on the ground. */
export const errandAt = (spot: Spot): Pick<AgentErrand, "spot" | "storey"> => {
  // Part of the way upstairs is still on the floor it's come from.
  const storey = Math.floor(storeyOf(spot));

  return { spot: { x: spot.x, z: spot.z }, ...(storey > 0 ? { storey } : {}) };
};

/** The spot an errand has its critter stand at, upstairs or down. */
export const errandSpot = ({ spot, storey = 0 }: Pick<AgentErrand, "spot" | "storey">): Spot => {
  return onStorey(spot, storey);
};
