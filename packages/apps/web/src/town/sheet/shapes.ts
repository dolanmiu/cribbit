import type { Vec2 } from "@punktown/crib/ground";

import { litPane, type Sheets, type Stuff, type Uv, type Vec3 } from "./sheet";

/** Somewhere to stand things: a place, and which way is along and out from it. */
export type Stand = {
  readonly at: Vec2;
  readonly along: Vec2;
  readonly out: Vec2;
};

/** From one end of something to the other. */
export type Span = readonly [number, number];

/** A place given as how far along, up and out it is from a stand. */
export const placeOn = ({ at, along, out }: Stand, u: number, y: number, d: number): Vec3 => {
  return [at.x + along.x * u + out.x * d, y, at.z + along.z * u + out.z * d];
};

/** Which way "along", "up" and "out" are from a stand, as a direction in the world. */
export const wayFrom = ({ along, out }: Stand, u: number, y: number, d: number): Vec3 => {
  return [along.x * u + out.x * d, y, along.z * u + out.z * d];
};

type Box = {
  readonly along: Span;
  readonly up: Span;
  readonly out: Span;
  readonly colour: string;
  readonly stuff?: Stuff;
  /** The faces to leave off, where something else hides them. */
  readonly without?: readonly ("back" | "bottom" | "top")[];
};

/** A square-cornered block on a stand, which nearly all of a house's woodwork is. */
export const box = (
  sheets: Sheets,
  stand: Stand,
  { along: [a, b], up: [low, high], out: [near, far], colour, stuff = "plain", without = [] }: Box,
): void => {
  const at = (u: number, y: number, d: number) => placeOn(stand, u, y, d);
  const way = (u: number, y: number, d: number) => wayFrom(stand, u, y, d);
  const faces: readonly (readonly [string, readonly Vec3[], Vec3])[] = [
    ["front", [at(a, low, far), at(b, low, far), at(b, high, far), at(a, high, far)], way(0, 0, 1)],
    [
      "back",
      [at(a, low, near), at(b, low, near), at(b, high, near), at(a, high, near)],
      way(0, 0, -1),
    ],
    [
      "left",
      [at(a, low, near), at(a, low, far), at(a, high, far), at(a, high, near)],
      way(-1, 0, 0),
    ],
    [
      "right",
      [at(b, low, near), at(b, low, far), at(b, high, far), at(b, high, near)],
      way(1, 0, 0),
    ],
    ["top", [at(a, high, near), at(b, high, near), at(b, high, far), at(a, high, far)], [0, 1, 0]],
    ["bottom", [at(a, low, near), at(b, low, near), at(b, low, far), at(a, low, far)], [0, -1, 0]],
  ];

  for (const [name, corners, facing] of faces) {
    if (!without.some((left) => left === name)) {
      const [across, tall] =
        name === "front" || name === "back" ? [b - a, high - low] : [far - near, high - low];

      sheets.face(stuff, {
        corners,
        facing,
        colour,
        foot: low,
        uvs:
          stuff === "glass"
            ? litPane(1)
            : [
                [0, 0],
                [across, 0],
                [across, tall],
                [0, tall],
              ],
      });
    }
  }
};

/**
 * A straight beam lying on a wall, from one place on it to another, whichever
 * way it leans. Its ends are left off: they run in under the beams it meets.
 * It's cut through as the wall is, where a leaning one that was pressed down
 * would be left standing out past what's left of the wall.
 */
export const beam = (
  sheets: Sheets,
  stand: Stand,
  [from, to]: readonly [Uv, Uv],
  { wide, out: [near, far], colour }: { wide: number; out: Span; colour: string },
): void => {
  const [u, y] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.max(1e-6, Math.hypot(u, y));
  const [du, dy] = [(-y / long) * (wide / 2), (u / long) * (wide / 2)];
  const edge = (way: 1 | -1, depth: number): readonly [Vec3, Vec3] => [
    placeOn(stand, from[0] + du * way, from[1] + dy * way, depth),
    placeOn(stand, to[0] + du * way, to[1] + dy * way, depth),
  ];
  const [[a, b], [d, c]] = [edge(-1, far), edge(1, far)];

  sheets.face("plain", {
    corners: [a, b, c, d],
    facing: wayFrom(stand, 0, 0, 1),
    colour,
    solid: true,
  });

  for (const way of [1, -1] as const) {
    const [outer, inner] = [edge(way, far), edge(way, near)];

    sheets.face("plain", {
      corners: [outer[0], outer[1], inner[1], inner[0]],
      facing: wayFrom(stand, du * way, dy * way, 0),
      colour,
      solid: true,
    });
  }
};

/** A rough little ball with eight faces, for flowers, leaves and finials. */
export const blob = (sheets: Sheets, [x, y, z]: Vec3, size: number, colour: string): void => {
  const around: readonly Vec3[] = [
    [x + size, y, z],
    [x, y, z + size],
    [x - size, y, z],
    [x, y, z - size],
  ];

  around.forEach((corner, index) => {
    const next = around[(index + 1) % 4];
    const facing: Vec3 = [(corner[0] + next[0]) / 2 - x, 0, (corner[2] + next[2]) / 2 - z];

    for (const tip of [1, -1]) {
      sheets.face("plain", {
        corners: [corner, next, [x, y + size * tip, z]],
        facing: [facing[0], size * tip * 0.5, facing[2]],
        colour,
        foot: y - size,
      });
    }
  });
};

/** How many sides a ball has, and where its two rings are: how far out, and how high. */
const roundness = {
  sides: 7,
  rings: [
    [0.94, -0.34],
    [0.74, 0.67],
  ],
} as const;

/** A ball shaded as if it were smooth, for leaves by the heap. It's open underneath, where it sits in the ground. */
export const ball = (sheets: Sheets, [x, y, z]: Vec3, size: number, colour: string): void => {
  const { sides, rings } = roundness;
  const onRing = ([out, up]: Span, side: number): Vec3 => {
    const turn = (side / sides) * Math.PI * 2;

    return [Math.cos(turn) * out, up, Math.sin(turn) * out];
  };
  const place = (ways: readonly Vec3[]) =>
    sheets.face("plain", {
      corners: ways.map((way): Vec3 => [x + way[0] * size, y + way[1] * size, z + way[2] * size]),
      facing: ways[0],
      colour,
      foot: y,
      normals: ways,
    });
  const [low, high] = rings;

  for (let side = 0; side < sides; side += 1) {
    place([onRing(low, side), onRing(low, side + 1), onRing(high, side + 1), onRing(high, side)]);
    place([onRing(high, side), onRing(high, side + 1), [0, 1, 0]]);
  }
};
