import {
  type Area,
  closestOnPath,
  distance,
  drumOf,
  isBuilt,
  isLand,
  lookAt,
  meadowGrid,
  meadowLot,
  type Path,
  type Town,
  type Vec2,
} from "@punktown/crib/ground";

import { isPier } from "../../town/land/raisePiers";
import { movedOut, shorelinesOf } from "../../town/land/shoreline";

/** How far from the nearest thing standing in it the sea still notices: past this it's open water. */
export const shoreReach = 2.5;

/** How far apart the places are that the field is worked out at. */
const step = 0.25;

/** The part of the sea it covers: the lot, and as far round it as a shore can be noticed. */
export const shoreArea: Area = {
  minX: meadowLot.minX - shoreReach,
  maxX: meadowLot.maxX + shoreReach,
  minZ: meadowLot.minZ - shoreReach,
  maxZ: meadowLot.maxZ + shoreReach,
};

export const shoreFieldSize = {
  width: Math.round((shoreArea.maxX - shoreArea.minX) / step) + 1,
  height: Math.round((shoreArea.maxZ - shoreArea.minZ) / step) + 1,
} as const;

/** Something the sea laps at: a line, or a place, and how thick it is either side. */
type Lapped = { readonly path: Path; readonly thick: number };

/** A post, a pile or the foot of an arch, one at each corner of whatever stands on them. */
const pile = 0.12;

/** How far a place is from a straight line, or from a place where the line goes nowhere. */
const awayFrom = ([from, to]: Path, at: Vec2): number => {
  return distance(from, to) < 1e-6 ? distance(from, at) : closestOnPath([from, to], at).distance;
};

/** Everything there is standing in the water: the land's edge, towers, and the legs of what's built out over it. */
const lappedIn = (town: Town): Lapped[] => {
  const standing = meadowGrid.plots.filter(({ id }) => !isLand(town, id));

  return [
    ...shorelinesOf(meadowGrid, town).map((shoreline) => {
      const edge = movedOut(shoreline, 0.1);

      return { path: [...edge, edge[0]], thick: 0 };
    }),
    ...standing
      .filter(({ id }) => lookAt(town, id, 0)?.round === true)
      .map(({ id }) => {
        const { at, radius } = drumOf(meadowGrid, town, id, 0);

        return { path: [at], thick: radius };
      }),
    ...standing
      .filter(({ id }) => isPier(town, id) || (isBuilt(town, id, 0) && !lookAt(town, id, 0)?.round))
      .flatMap(({ corners }) =>
        corners.map((corner) => ({ path: [meadowGrid.points[corner]], thick: pile })),
      ),
  ];
};

/**
 * How far each place in the sea is from the nearest thing standing in it, from
 * 0 at the water's edge to 255 at `shoreReach` and beyond. The sea is drawn by
 * looking it up, so its shallows and foam follow any shore people make.
 */
export const shoreField = (town: Town): Uint8Array<ArrayBuffer> => {
  const { width, height } = shoreFieldSize;
  const field = new Uint8Array(width * height).fill(255);

  for (const { path, thick } of lappedIn(town)) {
    // A place by itself is a line that goes nowhere.
    const pieces =
      path.length === 1
        ? [[path[0], path[0]]]
        : path.slice(1).map((to, index) => [path[index], to]);

    for (const piece of pieces) {
      const xs = piece.map(({ x }) => x);
      const zs = piece.map(({ z }) => z);
      const near = shoreReach + thick;
      const columnOf = (x: number) => (x - shoreArea.minX) / step;
      const rowOf = (z: number) => (z - shoreArea.minZ) / step;
      const [left, right] = [Math.min(...xs) - near, Math.max(...xs) + near].map(columnOf);
      const [back, front] = [Math.min(...zs) - near, Math.max(...zs) + near].map(rowOf);

      for (let row = Math.max(0, Math.ceil(back)); row <= Math.min(height - 1, front); row += 1) {
        for (
          let column = Math.max(0, Math.ceil(left));
          column <= Math.min(width - 1, right);
          column += 1
        ) {
          const at = { x: shoreArea.minX + column * step, z: shoreArea.minZ + row * step };
          const away = Math.max(0, awayFrom(piece, at) - thick);
          const index = row * width + column;

          field[index] = Math.min(field[index], Math.round((away / shoreReach) * 255));
        }
      }
    }
  }

  return field;
};
