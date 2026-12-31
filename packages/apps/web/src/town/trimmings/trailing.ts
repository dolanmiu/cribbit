import { chanceOf } from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import { ball, blob, placeOn, type Span, type Stand, wayFrom } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";

type Trail = {
  /** What it's called, which settles how it has grown. */
  readonly name: string;
  readonly along: Span;
  /** How high the edge it hangs over is. */
  readonly over: number;
  /** How far out from the stand that edge is. */
  readonly out: number;
  /** How far down the longest of it gets. */
  readonly longest: number;
  /** Stretches to leave clear, for a window coming up through it. */
  readonly clear?: readonly Span[];
};

/** About how far apart its clumps are, and how often there is one. */
const clumps = { apart: 0.135, often: 0.86 } as const;

const { leaves, blooms } = townColours;
const greens = leaves.slice(0, 3);

/** One strand hanging from a clump: leaves in pairs, smaller the further down they are. */
const strand = (
  sheets: Sheets,
  stand: Stand,
  [u, top, out]: readonly [number, number, number],
  long: number,
  chance: (what: string) => number,
): void => {
  const pairs = Math.max(2, Math.round(long / 0.055));

  for (let leaf = 0; leaf < pairs; leaf += 1) {
    const share = leaf / pairs;
    const size = 0.05 * (1 - share * 0.45);
    const y = top - share * long;
    const sway = (chance(`sway ${leaf}`) - 0.5) * 0.05;

    sheets.face("plain", {
      corners: [
        placeOn(stand, u + sway, y - size * 1.3, out + 0.012),
        placeOn(stand, u + sway + size, y, out + 0.03),
        placeOn(stand, u + sway, y + size * 0.8, out + 0.02),
        placeOn(stand, u + sway - size, y, out + 0.03),
      ],
      facing: wayFrom(stand, 0, 0.3, 1),
      colour: greens[leaf % greens.length],
    });
  }
};

/**
 * Plants spilling over an edge: a hedge of leafy clumps along it, some in
 * flower, with strands hanging down from it here and there. It's what softens
 * every straight line up high, so it goes along roofs, terraces and walls
 * alike.
 */
export const trailOver = (
  sheets: Sheets,
  stand: Stand,
  { name, along: [from, to], over, out, longest, clear = [] }: Trail,
): void => {
  const many = Math.max(1, Math.round((to - from) / clumps.apart));

  for (let index = 0; index < many; index += 1) {
    const chance = (what: string) => chanceOf(`${what} ${index} ${name}`);
    const u = from + ((index + 0.3 + chance("shift") * 0.4) / many) * (to - from);

    if (
      chance("clump") > clumps.often ||
      clear.some(([start, end]) => u > start - 0.06 && u < end + 0.06)
    ) {
      continue;
    }

    const size = 0.055 + chance("size") ** 1.6 * 0.085;

    ball(
      sheets,
      placeOn(stand, u, over + size * 0.1, out - size * 0.35),
      size,
      greens[Math.floor(chance("green") * greens.length)],
    );

    if (chance("flower") < 0.4) {
      blob(
        sheets,
        placeOn(stand, u + size * 0.3, over + size * 0.75, out + size * 0.35),
        0.032,
        blooms[Math.floor(chance("bloom") * blooms.length)],
      );
    }

    if (chance("hangs") < 0.5) {
      strand(sheets, stand, [u, over, out], longest * (0.4 + chance("long") * 0.6), chance);
    }
  }
};
