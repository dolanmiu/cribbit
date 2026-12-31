import { type OpeningKind, openingSpan, openingSpecs, pathLength } from "@punktown/crib/ground";

import type { OpeningView, WallView } from "../building/plan/planView";
import { partDepths } from "./wallLook";

/**
 * Wall proportions in world units. Walls stand a little taller than a critter
 * so rooms read clearly from the isometric camera.
 */
export const wallSize = {
  height: 1.25,
  thickness: 0.12,
  /** Sunk slightly into the meadow so no gap shows under a wall. */
  base: -0.06,
} as const;

/** The material a piece is made of, so fittings and trim can be coloured apart from the wall. */
export type WallPart = "wall" | "door" | "glass" | WallTrim;

/** What finishes a standing wall: its stone footing, the pale coping along its top, and its frames. */
export type WallTrim = "footing" | "coping" | "frame";

/** How far up a wall its footing comes, how tall its coping is, and how wide a frame's bars are. */
export const trimSize = { footing: 0.16, coping: 0.06, frame: 0.05 } as const;

type Range = readonly [number, number];

/**
 * A block of wall following the wall's path: `along` is the stretch of path it
 * covers and `up` its height from the wall's foot. `depth` scales the thickness,
 * so fittings sit inside the wall.
 */
export type WallPiece = {
  readonly key: string;
  readonly part: WallPart;
  readonly along: Range;
  readonly up: Range;
  readonly depth: number;
};

const fillParts: Readonly<Record<OpeningKind, WallPart>> = { door: "door", window: "glass" };

const piece = (part: WallPart, along: Range, up: Range): WallPiece => {
  return {
    key: `${part} ${along[0].toFixed(3)} ${up[0]}`,
    part,
    along,
    up,
    depth: partDepths[part],
  };
};

/**
 * Cuts each fitting's hole out of a wall: solid wall between the holes, wall
 * below and above each one, and the fitting itself in the gap. Every fitting
 * shares this, so a new one is only a new spec.
 */
export const wallPieces = (view: WallView): WallPiece[] => {
  const { height } = wallSize;
  const cut = [...view.openings].sort((a, b) => a.offset - b.offset);
  const edges = [
    0,
    ...cut.flatMap((opening) => openingSpan(opening.kind, opening.offset)),
    pathLength(view.path),
  ];
  const solid = edges
    .filter((_, index) => index % 2 === 0)
    .map((from, index) => piece("wall", [from, edges[index * 2 + 1]], [0, height]));
  const fitted = cut.flatMap((opening) => {
    const span = openingSpan(opening.kind, opening.offset);
    const { sill, head } = openingSpecs[opening.kind];

    return [
      piece("wall", span, [0, sill]),
      piece("wall", span, [head, height]),
      piece(fillParts[opening.kind], span, [sill, head]),
    ];
  });

  return [...solid, ...fitted].filter(
    (block) => block.up[1] > block.up[0] && block.along[1] > block.along[0],
  );
};

/** The bars framing a fitting: up both sides, over the top, and for a window, its sill and a cross. */
const framePieces = ({ kind, offset }: OpeningView): WallPiece[] => {
  const [from, to] = openingSpan(kind, offset);
  const { sill, head } = openingSpecs[kind];
  const { frame: bar } = trimSize;
  const frame = (along: Range, up: Range) => piece("frame", along, up);
  const middle = (sill + head) / 2;
  const cross =
    kind === "window"
      ? [
          frame([from - bar, to + bar], [sill - bar, sill]),
          frame([offset - bar / 3, offset + bar / 3], [sill, head]),
          frame([from, to], [middle - bar / 3, middle + bar / 3]),
        ]
      : [];

  return [
    frame([from - bar, from], [sill, head]),
    frame([to, to + bar], [sill, head]),
    frame([from - bar, to + bar], [head, head + bar]),
    ...cross,
  ];
};

/**
 * The trim on a standing wall: a stone footing between its doors, a coping
 * along the top, and a frame round each fitting.
 */
export const wallTrim = (view: WallView): WallPiece[] => {
  const length = pathLength(view.path);
  const doors = view.openings
    .filter(({ kind }) => openingSpecs[kind].sill === 0)
    .map(({ kind, offset }) => openingSpan(kind, offset))
    .sort(([a], [b]) => a - b);
  const starts = [0, ...doors.map(([, to]) => to)];
  const ends = [...doors.map(([from]) => from), length];

  const footings = starts
    .map((from, index) => piece("footing", [from, ends[index]], [0, trimSize.footing]))
    .filter(({ along }) => along[1] > along[0]);
  const coping = piece("coping", [0, length], [wallSize.height, wallSize.height + trimSize.coping]);

  return [...footings, coping, ...view.openings.flatMap(framePieces)];
};
