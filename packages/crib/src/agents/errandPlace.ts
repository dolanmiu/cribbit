import { errandSpot } from "../ground/places/errandSpot";
import {
  type Destination,
  type Neighbour,
  type ToolPlace,
  toolPlaceAt,
  visitorPlace,
} from "../ground/places/toolPlaces";
import { deskIn, type Yard } from "../ground/places/yard";
import type { HomePlan } from "../ground/town/homePlan";
import { onTheirFloors, type Spot } from "../ground/town/storeys";
import type { RunningCrib } from "../runningCrib";

/** Who's going: a critter, its place in the household, and where it is now. */
export type Goer = {
  readonly critterId: string;
  readonly slot: number;
  readonly from: Spot;
};

/**
 * Where a tool is used, or a neighbour is asked something, by whoever's going,
 * clear of everyone already out on an errand; or why it can't be. It's worked
 * out afresh for each errand, since the household can build in the meantime.
 */
export const errandPlace = (
  to: Destination | Neighbour,
  { critterId, slot: ownSlot, from }: Goer,
  crib: RunningCrib | null,
  home: HomePlan,
  yard: Yard,
): ToolPlace | string => {
  const household = crib?.critters ?? [];
  const taken = household.flatMap(({ id, errand }) =>
    id === critterId || errand === null || errand.over ? [] : [errandSpot(errand)],
  );

  if ("critterId" in to) {
    const slot = household.findIndex(({ id }) => id === to.critterId);
    const desks = household.flatMap(({ id }, other) =>
      id === critterId || other === slot ? [] : [deskIn(yard, other).spot],
    );

    return slot === -1
      ? "That critter has left the crib."
      : visitorPlace(to.critterId, deskIn(yard, slot), [...taken, ...desks]);
  }

  return toolPlaceAt(
    to,
    from,
    {
      home,
      furniture: onTheirFloors(home.town, crib?.furniture ?? []),
      yard,
      desk: deskIn(yard, ownSlot),
    },
    taken,
  );
};
