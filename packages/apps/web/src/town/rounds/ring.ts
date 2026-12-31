import type { Drum } from "@punktown/crib/ground";

import type { Stand } from "../sheet/shapes";
import { litPane, type Sheets, type Stuff, type Vec3 } from "../sheet/sheet";
import type { CutPiece, Rails } from "../walls/cutTops";
import { type LedgePlace, ledgeReach, ledgeWave } from "../walls/ledges";

/** How many flat faces go round anything round: enough that it reads as a curve under the ink. */
export const facets = 20;

/** Somewhere about a drum's middle: how far round, how high and how far out. */
export const aboutDrum = ({ at }: Drum, turn: number, y: number, radius: number): Vec3 => {
  return [at.x + Math.cos(turn) * radius, y, at.z + Math.sin(turn) * radius];
};

/** Where to stand something on a drum's wall at an angle: along it anticlockwise, and out from it. */
export const standOnDrum = ({ at, radius }: Drum, turn: number): Stand => {
  const out = { x: Math.cos(turn), z: Math.sin(turn) };

  return {
    at: { x: at.x + out.x * radius, z: at.z + out.z * radius },
    along: { x: -out.z, z: out.x },
    out,
  };
};

type Ring = {
  /** Its lower edge and its upper one: how high each is, and how far out. */
  readonly from: { readonly y: number; readonly radius: number };
  readonly to: { readonly y: number; readonly radius: number };
  readonly stuff: Stuff;
  readonly colour: string;
  /** Seen from the middle rather than from outside. */
  readonly inward?: boolean;
  /** Which of its faces to draw, for a ring with teeth. */
  readonly isThere?: (facet: number) => boolean;
  /** What to leave out of it, for a door. */
  readonly gaps?: readonly Gap[];
  /** How brightly it's lit at night, for a ring of glass. */
  readonly lit?: number;
};

/** Part of the way round a drum: the angle it's about, and how far it goes either side of that. */
export type Gap = { readonly turn: number; readonly half: number };

const wholeTurn = Math.PI * 2;

/** The parts of a stretch from one angle to the next that are clear of every gap. */
const clearOf = (stretch: readonly [number, number], gaps: readonly Gap[]) => {
  return gaps.reduce<readonly (readonly [number, number])[]>(
    (parts, { turn, half }) =>
      parts.flatMap(([a, b]) => {
        // The same gap a whole turn on, so one lying across the start of the ring is still found.
        const lap = Math.round(((a + b) / 2 - turn) / wholeTurn) * wholeTurn;
        const [from, to] = [turn + lap - half, turn + lap + half];

        return [
          [a, Math.min(b, from)],
          [Math.max(a, to), b],
        ].flatMap(([start, end]) => (end - start > 1e-4 ? [[start, end] as const] : []));
      }),
    [stretch],
  );
};

/**
 * A band round a drum: a wall, a slope, or, with both edges at one height, a
 * flat ring. Its faces are shaded as one curve, so it reads as round.
 */
export const ring = (
  sheets: Sheets,
  drum: Drum,
  { from, to, stuff, colour, inward = false, isThere = () => true, gaps = [], lit }: Ring,
): void => {
  const [rise, run] = [to.y - from.y, to.radius - from.radius];
  const slant = Math.hypot(rise, run);

  if (slant < 1e-6) {
    return;
  }

  // Square on to the band, seen from the side: out as it rises, and up as it narrows.
  const way = inward ? -1 : 1;
  const [out, up] = [(rise / slant) * way, (-run / slant) * way];
  const normalAt = (turn: number): Vec3 => [Math.cos(turn) * out, up, Math.sin(turn) * out];
  const middle = Math.max(from.radius, to.radius);

  const stretches = Array.from({ length: facets }, (_, facet) => facet)
    .filter(isThere)
    .flatMap((facet) =>
      clearOf([(facet / facets) * wholeTurn, ((facet + 1) / facets) * wholeTurn], gaps),
    );

  for (const [a, b] of stretches) {
    const isPoint = to.radius < 1e-6;
    const corners = [
      aboutDrum(drum, a, from.y, from.radius),
      aboutDrum(drum, b, from.y, from.radius),
      ...(isPoint
        ? [aboutDrum(drum, (a + b) / 2, to.y, 0)]
        : [aboutDrum(drum, b, to.y, to.radius), aboutDrum(drum, a, to.y, to.radius)]),
    ];
    const turns = isPoint ? [a, b, (a + b) / 2] : [a, b, b, a];
    const [low, high] = [0, slant].map((along) => (rise === 0 ? along : from.y + along));

    sheets.face(stuff, {
      corners,
      facing: normalAt((a + b) / 2),
      colour,
      solid: true,
      normals: turns.map(normalAt),
      uvs:
        lit === undefined
          ? turns.map((turn, index) => [turn * middle, index < 2 ? low : high])
          : litPane(lit),
    });
  }
};

/**
 * A round wall in pieces for the top of it where it's cut through: one to each
 * of its faces, and any of a face that's over a doorway by itself. `radii` is
 * how far out its outer edge, its middle and its inner edge are.
 */
export const cutRound = (
  drum: Drum,
  radii: readonly [number, number, number],
  gaps: readonly Gap[],
  aboveGap: number,
): CutPiece[] => {
  const railsAt = (turn: number) =>
    radii.map((radius) => {
      const [x, , z] = aboutDrum(drum, turn, 0, radius);

      return { x, z };
    }) as unknown as Rails;

  return Array.from({ length: facets }, (_, facet) => facet).flatMap((facet) => {
    const [a, b] = [(facet / facets) * wholeTurn, ((facet + 1) / facets) * wholeTurn];
    const walled = clearOf([a, b], gaps);
    const marks = [a, ...walled.flat(), b];

    // Marks go gap, wall, gap, and so on round it, with nothing in the gaps that aren't there.
    return marks.slice(1).flatMap((to, index): CutPiece[] =>
      to - marks[index] < 1e-4
        ? []
        : [
            {
              from: railsAt(marks[index]),
              to: railsAt(to),
              hole: index % 2 === 0 ? [0, aboveGap] : null,
            },
          ],
    );
  });
};

/** The places along the ledge of floor all the way round the inside of a tower. */
export const roundLedge = (drum: Drum, inner: number): LedgePlace[] =>
  Array.from({ length: facets * 2 + 1 }, (_, step) => {
    const turn = (step / (facets * 2)) * wholeTurn;
    const placeAt = (radius: number) => {
      const [x, , z] = aboutDrum(drum, turn, 0, radius);

      return { x, z };
    };
    const edge = placeAt(inner - ledgeReach);

    return { wall: placeAt(inner), edge: placeAt(inner - ledgeReach - ledgeWave(edge)) };
  });

/** A flat disc over a drum, looking up. */
export const disc = (
  sheets: Sheets,
  drum: Drum,
  y: number,
  radius: number,
  colour: string,
  stuff: Stuff = "plain",
): void => {
  sheets.face(stuff, {
    corners: Array.from({ length: facets }, (_, step) =>
      aboutDrum(drum, (step / facets) * Math.PI * 2, y, radius),
    ),
    facing: [0, 1, 0],
    colour,
  });
};
