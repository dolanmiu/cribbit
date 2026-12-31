import { chanceOf } from "@punktown/crib/ground";

import type { Vec3 } from "../../town/sheet/sheet";

/** How many puffs each chimney has in the air at once. */
export const puffsEach = 6;

/** How long a puff lasts, in seconds, and how high it gets by then. */
const puff = { lasts: 6, up: 1.3, drifts: 0.42, biggest: 0.085 } as const;

/** Where a puff is, `seconds` on, and how big: swelling as it leaves the chimney, and thinning to nothing. */
export const puffOver = (
  [x, y, z]: Vec3,
  index: number,
  seconds: number,
): { readonly at: Vec3; readonly size: number } => {
  const start = chanceOf(`smoke ${x.toFixed(2)} ${z.toFixed(2)}`);
  const age = (seconds / puff.lasts + start + index / puffsEach) % 1;
  const sway = Math.sin(age * 7 + start * 6) * 0.05 * age;

  return {
    at: [x + age ** 1.4 * puff.drifts + sway, y + 0.04 + age * puff.up, z + sway],
    size: puff.biggest * Math.sin(Math.PI * Math.min(1, age * 0.86 + 0.14)) ** 0.8,
  };
};
