import { blockId, meadowGrid, type Town } from "@punktown/crib/ground";

import { landStorey } from "../town/land/raiseLand";

/** When a block landed, in seconds on the town's clock, and how flat it starts: 1 for all the way. */
export type Landing = { readonly at: number; readonly squash: number };

/** Long enough ago to have settled. */
const settled: Landing = { at: -1000, squash: 0 };

/** How long after a block lands its neighbours feel it, and how much they give. */
const jolt = { after: 0.05, squash: 0.13 } as const;

/** Blocks laid in one go land one after another, but never so slowly that anyone waits. */
const stagger = { each: 0.045, most: 0.5 } as const;

/**
 * Remembers when each block landed, and each bit of land came up, by watching one town turn into the next,
 * whoever built it. The first town seen has always stood there.
 */
export type Landings = {
  /** Takes in the town as it now stands, at `now`. Being told of the same town again changes nothing. */
  readonly follow: (town: Town, now: number) => void;
  readonly of: (block: string) => Landing;
};

export const createLandings = (): Landings => {
  const landings = new Map<string, Landing>();
  let seen: Town | null = null;

  return {
    follow: (town, now) => {
      if (seen === town) {
        return;
      }

      const before = seen ?? town;
      const raised = [
        ...Object.keys(town.land).filter((plot) => !Object.hasOwn(before.land, plot)),
        ...Object.keys(town.paths).filter(
          (plot) => !Object.hasOwn(before.paths, plot) && !Object.hasOwn(town.land, plot),
        ),
      ].map((plot) => blockId(Number(plot), landStorey));
      const laid = [
        ...raised,
        ...Object.keys(town.blocks).filter((id) => before.blocks[id] !== town.blocks[id]),
      ];

      seen = town;

      for (const [index, id] of laid.entries()) {
        const at = now + Math.min(index * stagger.each, stagger.most);

        landings.set(id, { at, squash: 1 });

        const [plot, storey] = id.split(":").map(Number);

        for (const next of [
          ...meadowGrid.plots[plot].beside.map((beside) =>
            beside === null ? "" : blockId(beside, storey),
          ),
          blockId(plot, storey - 1),
        ]) {
          if (Object.hasOwn(town.blocks, next) && !laid.includes(next)) {
            landings.set(next, { at: at + jolt.after, squash: jolt.squash });
          }
        }
      }
    },
    of: (block) => landings.get(block) ?? settled,
  };
};
