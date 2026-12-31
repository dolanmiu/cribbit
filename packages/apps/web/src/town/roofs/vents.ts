import type { Vec2 } from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import { ring } from "../rounds/ring";
import type { Sheets } from "../sheet/sheet";

/** An enamelled vent, from the bottom up: how high over its foot each part starts, and how far out it is. */
const vent = { post: 0.072, collar: 0.1, lamp: 0.066, cap: 0.108 } as const;

/**
 * A round vent standing up through a roof, in place of a chimney: it lets the
 * warm air out of a house that has no need of a fire, and has a lamp round its
 * neck that comes on at dusk.
 */
export const raiseVent = (sheets: Sheets, at: Vec2, foot: number, high: number): void => {
  const { enamel, lamplight, copper } = townColours;
  const drum = { at, radius: vent.post };
  const [collar, neck, cap] = [high - 0.2, high - 0.17, high - 0.07];
  const band = (from: readonly [number, number], to: readonly [number, number], colour: string) =>
    ring(sheets, drum, {
      from: { y: from[0], radius: from[1] },
      to: { y: to[0], radius: to[1] },
      stuff: "plain",
      colour,
    });

  band([foot, vent.post], [collar, vent.post], enamel);
  band([collar, vent.collar], [neck, vent.collar], copper);
  band([neck, vent.collar], [neck, vent.lamp], copper);
  ring(sheets, drum, {
    from: { y: neck, radius: vent.lamp },
    to: { y: cap, radius: vent.lamp },
    stuff: "glass",
    colour: lamplight,
    lit: 1,
  });
  band([cap, vent.cap], [cap + 0.045, vent.cap], enamel);
  band([cap + 0.045, vent.cap], [high + 0.02, 0], enamel);
};
