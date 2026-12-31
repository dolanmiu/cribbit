import {
  lerp,
  outOf,
  type PlotId,
  type Side,
  sideEnds,
  type TownGrid,
  type Vec2,
} from "@punktown/crib/ground";

import { townColours } from "../look/paints";
import { alongOutline } from "../outline";
import type { Span } from "../sheet/shapes";
import type { Sheets, Vec3 } from "../sheet/sheet";
import { townSize } from "../size";
import type { RoofCover } from "./roofCover";
import type { RoofPlot } from "./roofLattice";
import { slope } from "./tiles";

const { drop, thick } = townSize.roof;

/** A place on a roof: where it is on the ground, and how high. */
type RoofPoint = { readonly at: Vec2; readonly y: number };

const raised = ({ at, y }: RoofPoint, by = 0): Vec3 => [at.x, y + by, at.z];

/** Where the corner of an overhang is: out from both edges where another meets it, or straight out where none does. */
const overhang = (at: Vec2, over: number, out: Vec2, next: Vec2 | null): Vec2 => {
  const sum = next === null ? out : { x: out.x + next.x, z: out.z + next.z };
  const share = Math.max(0.45, sum.x * out.x + sum.z * out.z);

  return { x: at.x + (sum.x * over) / share, z: at.z + (sum.z * over) / share };
};

/** One piece of overhang, from the wall out to its edge at each end. */
type Piece = { readonly inner: [RoofPoint, RoofPoint]; readonly outer: [RoofPoint, RoofPoint] };

type HangOver = {
  readonly grid: TownGrid;
  readonly roof: ReadonlyMap<PlotId, RoofPlot>;
  readonly plot: PlotId;
  readonly side: Side;
  readonly top: number;
  /** How far out it hangs from the line between plots. */
  readonly over: number;
  readonly cover: RoofCover;
  /** The stretch of it a dormer comes up through, as shares of the way along. */
  readonly gap: Span | null;
};

/** The part of a roof that hangs out over a wall, with its pale edge and its underside. */
export const hangOver = (
  sheets: Sheets,
  { grid, roof, plot, side, top, over, cover, gap }: HangOver,
): void => {
  const isIn = (id: PlotId) => roof.has(id);
  const out = outOf(grid, plot, side);
  const [from, to] = sideEnds(grid, plot, side);
  const height = roof.get(plot)?.middles[side] ?? 0;
  const along = { x: -out.z, z: out.x };
  const end = (at: Vec2, by: 1 | -1): RoofPoint => {
    const met = alongOutline(grid, isIn, { plot, side }, by);
    const hangs = roof.get(met.plot)?.edges[met.side] === "eave";

    return {
      at: overhang(at, over, out, hangs ? outOf(grid, met.plot, met.side) : null),
      y: top - drop,
    };
  };
  const between = (share: number): readonly [RoofPoint, RoofPoint] => {
    const at = lerp(from, to, share);

    return [
      { at, y: top + height },
      { at: overhang(at, over, out, null), y: height > 0 ? top + height : top - drop },
    ];
  };
  const [near, far] = (gap ?? [0.5, 0.5]).map(between);
  const pieces: readonly Piece[] = [
    { inner: [{ at: from, y: top }, near[0]], outer: [end(from, -1), near[1]] },
    { inner: [far[0], { at: to, y: top }], outer: [far[1], end(to, 1)] },
  ];

  for (const { inner, outer } of pieces) {
    const [a, b, c, d] = [inner[0], inner[1], outer[1], outer[0]];

    slope(sheets, [raised(a), raised(b), raised(c)], cover);
    slope(sheets, [raised(a), raised(c), raised(d)], cover);
    sheets.face("plain", {
      corners: [raised(d), raised(c), raised(c, -thick), raised(d, -thick)],
      facing: [out.x, 0, out.z],
      colour: townColours.trim,
    });
    sheets.face("plain", {
      corners: [raised(a, -thick), raised(b, -thick), raised(c, -thick), raised(d, -thick)],
      facing: [0, -1, 0],
      colour: townColours.trim,
    });

    for (const [wall, edge, way] of [
      [a, d, -1],
      [b, c, 1],
    ] as const) {
      sheets.face("plain", {
        corners: [raised(wall), raised(edge), raised(edge, -thick), raised(wall, -thick)],
        facing: [along.x * way, 0, along.z * way],
        colour: townColours.trim,
      });
    }
  }
};
