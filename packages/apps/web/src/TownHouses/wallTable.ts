import { DataTexture, FloatType, RGBAFormat } from "three";

import { mostStoreys } from "@punktown/crib/ground";

import type { WallRun } from "../town/sheet/sheet";
import { wallColumns } from "./cutaway";

const columns = wallColumns.firstStorey + mostStoreys;

/**
 * A building's walls as its shaders look them up, a row to each: how high it's
 * cut and which storey it goes up from, and then, for each storey that might be
 * looked at, which way the walls at either end of it look, as angles, and how
 * high those are cut. A corner of a wall only has to say which wall it's on, or
 * it would have to carry all of that with it.
 */
export const wallTable = (walls: readonly WallRun[]): DataTexture => {
  const table = new Float32Array(walls.length * columns * 4);
  const angle = ({ x, z }: { readonly x: number; readonly z: number }) => Math.atan2(z, x);

  for (const [row, { crown, from, meets }] of walls.entries()) {
    const start = row * columns;

    table.set([crown, from], (start + wallColumns.itself) * 4);

    for (const [storey, [before, after]] of meets.entries()) {
      table.set(
        [angle(before.out), angle(after.out), before.crown, after.crown],
        (start + wallColumns.firstStorey + storey) * 4,
      );
    }
  }

  const texture = new DataTexture(table, columns, walls.length, RGBAFormat, FloatType);

  texture.needsUpdate = true;

  return texture;
};
