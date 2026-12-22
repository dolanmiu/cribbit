import { pathLength } from "../building/geometry/polyline";
import type { OpeningView, Tone, WallView } from "../building/mode/planViews";
import { openingSpan } from "../building/openings/openingFit";
import { type OpeningKind, openingSpecs } from "../building/openings/openingKind";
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
 * so fittings sit inside the wall and a blocked ghost pokes out of it.
 */
export type WallPiece = {
  readonly key: string;
  readonly part: WallPart;
  readonly along: Range;
  readonly up: Range;
  readonly depth: number;
  readonly tone: Tone;
};

const fillParts: Readonly<Record<OpeningKind, WallPart>> = { door: "door", window: "glass" };

/** A ghost for a fitting with no room stands proud of the wall instead of cutting it. */
const blockedDepth = 1.4;

const piece = (part: WallPart, along: Range, up: Range, depth: number, tone: Tone): WallPiece => {
  return { key: `${part} ${along[0].toFixed(3)} ${up[0]}`, part, along, up, depth, tone };
};

/**
 * Cuts each fitting's hole out of a wall: solid wall between the holes, wall
 * below and above each one, and the fitting itself in the gap. Every fitting
 * shares this, so a new one is only a new spec.
 */
export const wallPieces = (view: WallView): WallPiece[] => {
  const { height } = wallSize;
  const toneOf = (own: Tone): Tone => (view.tone === "solid" ? own : view.tone);
  const cut = view.openings
    .filter((opening) => opening.tone !== "blocked")
    .sort((a, b) => a.offset - b.offset);
  const edges = [
    0,
    ...cut.flatMap((opening) => openingSpan(opening.kind, opening.offset)),
    pathLength(view.path),
  ];
  const solid = edges
    .filter((_, index) => index % 2 === 0)
    .map((from, index) =>
      piece("wall", [from, edges[index * 2 + 1]], [0, height], 1, toneOf("solid")),
    );
  const fitted = cut.flatMap((opening) => {
    const span = openingSpan(opening.kind, opening.offset);
    const { sill, head } = openingSpecs[opening.kind];
    const fill = fillParts[opening.kind];

    return [
      piece("wall", span, [0, sill], 1, toneOf("solid")),
      piece("wall", span, [head, height], 1, toneOf("solid")),
      piece(fill, span, [sill, head], partDepths[fill], toneOf(opening.tone)),
    ];
  });
  const blocked = view.openings
    .filter((opening) => opening.tone === "blocked")
    .map((opening) => {
      const { sill, head } = openingSpecs[opening.kind];

      return piece(
        fillParts[opening.kind],
        openingSpan(opening.kind, opening.offset),
        [sill, head],
        blockedDepth,
        "blocked",
      );
    });

  return [...solid, ...fitted, ...blocked].filter(
    (block) => block.up[1] > block.up[0] && block.along[1] > block.along[0],
  );
};

/** The bars framing a fitting: up both sides, over the top, and for a window, its sill and a cross. */
const framePieces = ({ kind, offset }: OpeningView): WallPiece[] => {
  const [from, to] = openingSpan(kind, offset);
  const { sill, head } = openingSpecs[kind];
  const { frame: bar } = trimSize;
  const frame = (along: Range, up: Range) => piece("frame", along, up, partDepths.frame, "solid");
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
 * along the top, and a frame round each fitting. A wall not built yet, or on
 * its way out, has none, and nor does a fitting that isn't settled in it.
 */
export const wallTrim = (view: WallView): WallPiece[] => {
  if (view.tone !== "solid") {
    return [];
  }

  const length = pathLength(view.path);
  const doors = view.openings
    .filter(({ kind, tone }) => openingSpecs[kind].sill === 0 && tone !== "blocked")
    .map(({ kind, offset }) => openingSpan(kind, offset))
    .sort(([a], [b]) => a - b);
  const starts = [0, ...doors.map(([, to]) => to)];
  const ends = [...doors.map(([from]) => from), length];

  const footings = starts
    .map((from, index) =>
      piece("footing", [from, ends[index]], [0, trimSize.footing], partDepths.footing, "solid"),
    )
    .filter(({ along }) => along[1] > along[0]);
  const coping = piece(
    "coping",
    [0, length],
    [wallSize.height, wallSize.height + trimSize.coping],
    partDepths.coping,
    "solid",
  );

  return [
    ...footings,
    coping,
    ...view.openings.filter(({ tone }) => tone === "solid").flatMap(framePieces),
  ];
};
