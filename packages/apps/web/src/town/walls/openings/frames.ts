import { chanceOf } from "@punktown/crib/ground";

import { townColours } from "../../look/paints";
import { box, placeOn, type Span, type Stand, wayFrom } from "../../sheet/shapes";
import { litPane, type Sheets, type Vec3 } from "../../sheet/sheet";
import { townSize } from "../../size";

const { frame, wall } = townSize;

/** The four edges of a hole, from one depth of the wall to another. */
export const reveal = (
  sheets: Sheets,
  stand: Stand,
  [a, b]: Span,
  [low, high]: Span,
  [near, far]: Span,
): void => {
  const at = (u: number, y: number, d: number) => placeOn(stand, u, y, d);
  const edges: readonly (readonly [readonly Vec3[], Vec3])[] = [
    [
      [at(a, low, near), at(a, low, far), at(a, high, far), at(a, high, near)],
      wayFrom(stand, 1, 0, 0),
    ],
    [
      [at(b, low, near), at(b, low, far), at(b, high, far), at(b, high, near)],
      wayFrom(stand, -1, 0, 0),
    ],
    [
      [at(a, high, near), at(b, high, near), at(b, high, far), at(a, high, far)],
      [0, -1, 0],
    ],
    [
      [at(a, low, near), at(b, low, near), at(b, low, far), at(a, low, far)],
      [0, 1, 0],
    ],
  ];

  for (const [corners, facing] of edges) {
    sheets.face("plain", { corners, facing, colour: townColours.trim });
  }
};

/** The bars round a hole, standing just proud of the wall. */
export const surround = (
  sheets: Sheets,
  stand: Stand,
  [a, b]: Span,
  [low, high]: Span,
  sill: boolean,
): void => {
  const out: Span = [wall, wall + 0.025];
  const bar = (along: Span, up: Span, proud = out) =>
    box(sheets, stand, { along, up, out: proud, colour: townColours.trim, without: ["back"] });

  bar([a - frame, a], [low, high]);
  bar([b, b + frame], [low, high]);
  bar([a - frame, b + frame], [high, high + frame]);

  if (sill) {
    bar([a - frame - 0.02, b + frame + 0.02], [low - frame, low], [wall, wall + 0.07]);
  }
};

/** Most windows have somebody in, or a light left on. */
const homeAtNight = 0.72;

/** A pane seen from both sides. Whether there's a light behind it at night goes along with it. */
export const pane = (
  sheets: Sheets,
  stand: Stand,
  [a, b]: Span,
  [low, high]: Span,
  d: number,
): void => {
  const [x, y, z] = placeOn(stand, a, low, 0);
  const lit = chanceOf(`lit ${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)}`) < homeAtNight ? 1 : 0;

  for (const [depth, way] of [
    [d + 0.004, 1],
    [d - 0.004, -1],
  ]) {
    sheets.face("glass", {
      corners: [
        placeOn(stand, a, low, depth),
        placeOn(stand, b, low, depth),
        placeOn(stand, b, high, depth),
        placeOn(stand, a, high, depth),
      ],
      facing: wayFrom(stand, 0, 0, way),
      colour: townColours.glass,
      uvs: litPane(lit),
    });
  }
};

/** How many straight pieces half a pointed arch is drawn in, and where it springs from, down from its point. */
const archPieces = 5;

/**
 * Fills in the top of a square hole to leave a pointed arch, in stone just
 * proud of the wall on both its faces, or only the outer one.
 */
export const pointedHead = (
  sheets: Sheets,
  stand: Stand,
  [a, b]: Span,
  high: number,
  rise: number,
  faces: readonly number[],
): void => {
  const [middle, half] = [(a + b) / 2, (b - a) / 2];
  const curve = Array.from({ length: archPieces * 2 + 1 }, (_, step): readonly [number, number] => {
    const across = step / archPieces - 1;

    return [middle + across * half, high - rise + rise * (1 - Math.abs(across)) ** 0.58];
  });

  for (const depth of faces) {
    for (const [index, from] of curve.slice(0, -1).entries()) {
      const to = curve[index + 1];

      sheets.face("plain", {
        corners: [
          placeOn(stand, from[0], from[1], depth),
          placeOn(stand, to[0], to[1], depth),
          placeOn(stand, to[0], high, depth),
          placeOn(stand, from[0], high, depth),
        ],
        facing: wayFrom(stand, 0, 0, Math.sign(depth)),
        colour: townColours.trim,
      });
    }
  }
};
