import {
  type Block,
  chanceOf,
  drumOf,
  lookAt,
  type Town,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import { paintLooks, townColours, townHabits } from "../look/paints";
import { capOver, topOf } from "../rounds/caps";
import { box, type Stand } from "../sheet/shapes";
import type { Sheets, Vec3 } from "../sheet/sheet";
import { footOf, townSize } from "../size";
import { raiseFlag } from "./flag";
import type { RoofPatch } from "./roofLattice";

/** A pole at the very top of a building, and what it carries: a wind wheel, or a flag of some colour. */
export type Mast = {
  readonly at: Vec2;
  readonly foot: number;
  readonly carries: "wheel" | "flag";
  readonly colour: string;
};

/** A wind wheel, drawn apart from its building because it turns. */
export type WindWheel = { readonly at: Vec3; readonly size: number };

/** How far over the top of its walls a spire comes to its point. */
const spireTop = townSize.roof.lift + townSize.roof.spire;

/** How high a wheel's hub is over the foot of its mast, and how far out its blades reach. */
const wheel = { high: 0.86, reach: 0.72 } as const;

/** How often a round tower, and the flat top of a castle, has a mast at all. */
const often = { cap: 0.8, castle: 0.3 } as const;

const carrying = (at: Vec2, foot: number, colour: string, name: string): Mast => ({
  at,
  foot,
  colour,
  carries: chanceOf(`wind wheel ${name}`) < townHabits.windWheels ? "wheel" : "flag",
});

/** The mast on top of a block, if there's one: on spires, most round towers and now and then a castle. */
export const mastOver = (
  grid: TownGrid,
  town: Town,
  { plot, storey }: Block,
  patch: RoofPatch | undefined,
): Mast | null => {
  const look = lookAt(town, plot, storey);

  if (look === null || lookAt(town, plot, storey + 1) !== null) {
    return null;
  }

  const { middle } = grid.plots[plot];
  const { wall, roof } = paintLooks[look.paint];
  const top = footOf(storey + 1);

  if (patch?.spire === true) {
    return carrying(middle, top + spireTop, wall, `${plot}`);
  }

  if (look.round && !look.battlements) {
    const drum = drumOf(grid, town, plot, storey);

    return chanceOf(`flag ${plot}`) < often.cap
      ? carrying(drum.at, top + topOf(capOver(plot), drum.radius), wall, `${plot}`)
      : null;
  }

  return look.battlements &&
    !look.round &&
    storey >= 1 &&
    chanceOf(`standard ${plot}`) < often.castle
    ? carrying(middle, top + 0.1, roof, `${plot}`)
    : null;
};

/** The wheel a mast carries, or none if it flies a flag. */
export const wheelOn = ({ at, foot, carries }: Mast): WindWheel | null =>
  carries === "wheel" ? { at: [at.x, foot + wheel.high, at.z], size: wheel.reach } : null;

/** Puts up a mast and, if that's what it carries, its flag. The wheel itself is drawn by whatever turns it. */
export const raiseMast = (sheets: Sheets, { at, foot, carries, colour }: Mast): void => {
  if (carries === "flag") {
    raiseFlag(sheets, at, foot, colour);

    return;
  }

  const stand: Stand = { at, along: { x: 1, z: 0 }, out: { x: 0, z: 1 } };
  const about = (size: number): [number, number] => [-size, size];

  box(sheets, stand, {
    along: about(0.02),
    up: [foot - 0.12, foot + wheel.high],
    out: about(0.02),
    colour: townColours.enamel,
  });
  // The housing its wheel turns in front of.
  box(sheets, stand, {
    along: [-0.12, 0.11],
    up: [foot + wheel.high - 0.04, foot + wheel.high + 0.04],
    out: about(0.04),
    colour: townColours.copper,
  });
};
