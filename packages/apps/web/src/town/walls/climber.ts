import { chanceOf } from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import { placeOn, type Span, type Stand, wayFrom } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";
import { townSize } from "../size";

/** How many walls that could have a climber do. */
const howMany = 0.36;

/** How many leaves one has, how much of a wall it spreads along, and how high it gets at its root. */
const climber = { leaves: 130, along: 0.66, up: 1.16 } as const;

/** How close leaves come to a door or a window. */
const clear = 0.07;

const { leaves } = townColours;

/** Whether something grows up a wall of its own accord. */
export const hasClimber = (name: string): boolean => chanceOf(`climber ${name}`) < howMany;

/**
 * Something climbing a wall from one end of its foot: thick with leaves where
 * it's rooted, thinning as it spreads, and never over a window. Now and then
 * one has turned for the autumn.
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
  const colours = chance("turned") < 0.34 ? leaves.slice(3) : leaves.slice(0, 3);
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
      colour: colours[leaf % colours.length],
    });
  }
};
