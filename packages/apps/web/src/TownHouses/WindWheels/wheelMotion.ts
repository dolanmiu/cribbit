import { chanceOf } from "@punktown/crib/ground";

import type { Vec3 } from "../../town/sheet/sheet";

/** How long the quickest wheel takes to go round, in seconds, and how much longer the slowest does. */
const lap = { quickest: 5, spread: 3 } as const;

/** How far round a wheel has got, `seconds` on: each at a pace of its own, so no two keep step. */
export const turnOf = ([x, , z]: Vec3, seconds: number): number => {
  const own = chanceOf(`turns ${x.toFixed(2)} ${z.toFixed(2)}`);

  return (seconds / (lap.quickest + own * lap.spread) + own) * Math.PI * 2;
};
