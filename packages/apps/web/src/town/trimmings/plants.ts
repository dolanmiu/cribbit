import { chanceOf, type Vec2 } from "@punktown/crib/ground";

import { mixed, townColours } from "../look/paints";
import { ball, blob, box, type Stand } from "../sheet/shapes";
import type { Sheets } from "../sheet/sheet";

/** Somewhere to stand a thing that looks the same from every side. */
export const standAt = (at: Vec2): Stand => ({ at, along: { x: 1, z: 0 }, out: { x: 0, z: 1 } });

/** A leafy heap: one ball in the middle with smaller ones round it, in two shades of its own colour. */
export const leafy = (sheets: Sheets, { x, z }: Vec2, foot: number, size: number): void => {
  const { leaves, trim } = townColours;
  const chance = (what: string) => chanceOf(`${what} ${x.toFixed(2)} ${z.toFixed(2)}`);
  // Most are green, and a few are in full flower.
  const colour = leaves[Math.floor(chance("leaf") ** 1.5 * leaves.length)];
  const light = mixed(colour, trim, 0.16);
  const round = 5;

  ball(sheets, [x, foot + size * 0.78, z], size, light);

  for (let index = 0; index < round; index += 1) {
    const turn = ((index + chance("turn")) / round) * Math.PI * 2;
    const [out, own] = [size * 0.72, size * (0.52 + chance(`ball ${index}`) * 0.24)];

    ball(
      sheets,
      [x + Math.cos(turn) * out, foot + own * 0.7, z + Math.sin(turn) * out],
      own,
      index % 2 === 0 ? colour : light,
    );
  }
};

export const bush = (sheets: Sheets, at: Vec2, foot = 0): void => {
  leafy(sheets, at, foot, 0.17 + chanceOf(`bush ${at.x.toFixed(2)}`) * 0.07);
};

export const pot = (sheets: Sheets, at: Vec2): void => {
  const about = (size: number): [number, number] => [-size, size];

  box(sheets, standAt(at), {
    along: about(0.1),
    up: [0, 0.17],
    out: about(0.1),
    colour: townColours.chimney,
  });
  leafy(sheets, at, 0.14, 0.12);
};

/** Tall flowers, a stack of blooms up each stem. */
export const spires = (sheets: Sheets, { x, z }: Vec2, foot = 0): void => {
  const { blooms, leaf } = townColours;
  const colour = blooms[3 + Math.floor(chanceOf(`spires ${x.toFixed(2)}`) * 2)];

  for (let stem = 0; stem < 4; stem += 1) {
    const turn = (stem / 4) * Math.PI * 2 + x;
    const at = [x + Math.cos(turn) * 0.1, z + Math.sin(turn) * 0.1];
    const high = 0.34 + chanceOf(`spire ${z.toFixed(2)} ${stem}`) * 0.2;

    blob(sheets, [at[0], foot + 0.07, at[1]], 0.08, leaf);

    for (let bloom = 0; bloom < 4; bloom += 1) {
      blob(
        sheets,
        [at[0], foot + high * (0.42 + bloom * 0.19), at[1]],
        0.052 - bloom * 0.009,
        colour,
      );
    }
  }
};

export const flowers = (sheets: Sheets, { x, z }: Vec2, foot = 0): void => {
  const { blooms, leaf } = townColours;

  for (let stem = 0; stem < 5; stem += 1) {
    const turn = chanceOf(`turn ${x} ${stem}`) * Math.PI * 2;
    const out = 0.06 + chanceOf(`out ${z} ${stem}`) * 0.13;
    const at = [x + Math.cos(turn) * out, z + Math.sin(turn) * out];
    const high = 0.13 + chanceOf(`high ${x} ${stem}`) * 0.1;

    blob(sheets, [at[0], foot + 0.05, at[1]], 0.06, leaf);
    blob(
      sheets,
      [at[0], foot + high, at[1]],
      0.05,
      blooms[Math.floor(chanceOf(`bloom ${x} ${z} ${stem}`) * blooms.length)],
    );
  }
};

/** A small tree, with fruit on some: only for up on a roof, since the meadow has trees of its own. */
export const sapling = (sheets: Sheets, at: Vec2, foot: number): void => {
  const { piles, gold } = townColours;
  const name = `${at.x.toFixed(2)} ${at.z.toFixed(2)}`;
  const size = 0.2 + chanceOf(`sapling ${name}`) * 0.06;
  const crown = foot + 0.34;

  box(sheets, standAt(at), {
    along: [-0.028, 0.028],
    up: [foot, crown + 0.08],
    out: [-0.028, 0.028],
    colour: piles,
    without: ["bottom", "top"],
  });
  leafy(sheets, at, crown - 0.04, size);

  if (chanceOf(`fruit ${name}`) < 0.6) {
    for (let fruit = 0; fruit < 6; fruit += 1) {
      const turn = (fruit / 6) * Math.PI * 2 + size * 9;
      const out = size * 1.2;

      blob(
        sheets,
        [
          at.x + Math.cos(turn) * out,
          crown + size * (0.3 + chanceOf(`hangs ${name} ${fruit}`) * 0.7),
          at.z + Math.sin(turn) * out,
        ],
        0.036,
        gold,
      );
    }
  }
};
