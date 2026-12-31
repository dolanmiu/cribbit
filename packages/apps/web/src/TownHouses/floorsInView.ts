import { createContext, useContext } from "react";

import {
  areasAt,
  type Block,
  type HomePlan,
  meadowGrid,
  type PlotId,
  plotUnder,
  type Spot,
  storeyOf,
  type TownArea,
} from "@punktown/crib/ground";

import { buildingsOf } from "../town/buildings";
import type { OpenHouses } from "./openHouses";

/**
 * Whether what's indoors is there to be seen, as houses open and shut. Walls
 * and roofs are cut away as they're drawn, and whatever stood on a floor that's
 * gone with them would be left hanging in the air.
 */
export type FloorsInView = {
  /**
   * Whether something at a spot has the floor it's on drawn under it. Whoever's
   * in sight already doesn't wait for that floor to come all the way out, or
   * they'd be gone for a moment as they stepped off the stairs.
   */
  readonly isShown: (at: Spot, inSight?: boolean) => boolean;
  /**
   * Whether something at a spot can be pressed, rather than being on another
   * floor than the one being looked at. Anything in a shut house can, so that
   * pressing where it stands opens the house.
   */
  readonly isInReach: (at: Spot) => boolean;
};

/** Everything in sight, where there are no houses to be hidden in. */
export const allInView: FloorsInView = { isShown: () => true, isInReach: () => true };

/** How much of a floor may still be to come, at its very front, when what stands on it is shown. */
const nearlyOut = 0.05;

/** What stands over a spot nobody can be indoors at. */
const noHouse = "";

/** Says which building anything is in, on whichever floor. */
export type HousesUnder = {
  /** The one that has a plot. */
  readonly over: (plot: PlotId | null) => string | null;
  /** The one a spot's in, or `null` out of doors. */
  readonly at: (spot: Spot) => string | null;
  /** Every one that has any of the room a block's part of: upstairs, a room can go on over the house next door. */
  readonly sharing: (block: Block) => readonly string[];
};

export const housesUnder = ({ town }: HomePlan): HousesUnder => {
  const houseOn = new Map<PlotId, string>(
    buildingsOf(meadowGrid, town).flatMap(({ id, plots }) =>
      plots.map((plot) => [plot, id] as const),
    ),
  );
  const rooms = new Map<number, readonly TownArea[]>();
  const roomsOn = (storey: number): readonly TownArea[] => {
    const known = rooms.get(storey) ?? areasAt(meadowGrid, town, storey);

    rooms.set(storey, known);

    return known;
  };
  const over = (plot: PlotId | null): string | null =>
    plot === null ? null : (houseOn.get(plot) ?? null);

  return {
    over,
    at: (spot: Spot): string | null =>
      over(plotUnder(meadowGrid, town, spot, Math.floor(storeyOf(spot)))),
    sharing: ({ plot, storey }) => {
      const room = roomsOn(storey).find(({ plots }) => plots.includes(plot));

      return [...new Set((room?.plots ?? [plot]).flatMap((each) => over(each) ?? []))];
    },
  };
};

/**
 * What's in view of a home while its houses are open as `openingOf` says.
 * Looking up a floor, what's on it waits for the floor itself to come out.
 */
export const floorsInView = (
  home: HomePlan,
  { openingOf, levelOf }: Pick<OpenHouses, "openingOf" | "levelOf">,
): FloorsInView => {
  const { at: houseAt } = housesUnder(home);

  return {
    isShown: (at, inSight = false) => {
      const storey = Math.floor(storeyOf(at));

      if (storey === 0) {
        return true;
      }

      const house = houseAt(at) ?? noHouse;
      const opening = openingOf(house);

      return (
        opening !== null &&
        storey <= opening.floor &&
        (inSight || storey - (levelOf(house) ?? opening.floor) < nearlyOut)
      );
    },
    isInReach: (at) => {
      const storey = Math.floor(storeyOf(at));
      const house = houseAt(at);
      const opening = house === null && storey === 0 ? null : openingOf(house ?? noHouse);

      return opening === null || storey === opening.floor;
    },
  };
};

const InView = createContext(allInView);

/** Hands what's in view to everything indoors, however deep in the scene it is. */
export const FloorsInViewProvider = InView.Provider;

export const useFloorsInView = (): FloorsInView => useContext(InView);
