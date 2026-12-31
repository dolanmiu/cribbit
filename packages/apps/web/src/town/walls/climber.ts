import { chanceOf } from "@punktown/crib/ground";

import { townColours, townHabits } from "../look/paints";
import { placeOn, type Span, type Stand, wayFrom } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { townSize } from "../size";

/** How many leaves one has, how much of a wall it spreads along, and how high it gets at its root. */
const climber = { leaves: 130, along: 0.66, up: 1.16 } as const;

/** How close leaves come to a door or a window. */
const clear = 0.07;

const { leaves, blooms } = townColours;

/** How many climbers are in flower, and one leaf in how many is a flower on one that is. */
const flowering = { often: 0.6, every: 8 } as const;

/** Whether something grows up a wall of its own accord. */
export const hasClimber = (name: string): boolean =>
  chanceOf(`climber ${name}`) < townHabits.climbers;

/**
 * Something climbing a wall from one end of its foot: thick with leaves where
 * it's rooted, thinning as it spreads, and never over a window. More than half
 * are in flower.
 */
export const raiseClimber = (
  sheets: Sheets,
  stand: Stand,
  name: string,
  [from, to]: Span,
  holes: readonly { readonly along: Span; readonly up: Span }[],
): void => {
  const chance = (what: string) => chanceOf(`${what} ${name}`);
  const fromStart = chance("root") < 0.5;
  const greens = leaves.slice(0, 3);
  const bloom =
    chance("flowering") < flowering.often
      ? blooms[Math.floor(chance("bloom") * blooms.length)]
      : null;
  const spread = (to - from) * climber.along;

  for (let leaf = 0; leaf < climber.leaves; leaf += 1) {
    const share = chance(`along ${leaf}`) ** 1.5;
    const u = fromStart ? from + share * spread : to - share * spread;
    const y = chance(`up ${leaf}`) ** 0.8 * climber.up * (1 - share ** 1.4) + 0.05;
    const size = 0.045 + chance(`size ${leaf}`) * 0.045;
    const isClear = holes.every(
      ({ along, up }) =>
        u < along[0] - clear || u > along[1] + clear || y < up[0] - clear || y > up[1] + clear,
    );

    if (!isClear) {
      continue;
    }

    const out = townSize.wall + 0.012 + chance(`out ${leaf}`) * 0.03;
    const lean = (chance(`lean ${leaf}`) - 0.5) * size;

    sheets.face("plain", {
      corners: [
        placeOn(stand, u + lean, y - size, out + 0.03),
        placeOn(stand, u + size * 0.8, y, out + 0.012),
        placeOn(stand, u - lean, y + size, out),
        placeOn(stand, u - size * 0.8, y, out + 0.012),
      ],
      facing: wayFrom(stand, 0, 0.3, 1),
      colour: bloom !== null && leaf % flowering.every === 0 ? bloom : greens[leaf % greens.length],
    });
  }
};
