import type { Vec2 } from "../geometry/vec2";
import type { Area } from "../lot/lot";

/**
 * Side of a navigation cell in world units. Walls can run at any angle, so the
 * walkable floor is sampled finely: a quarter of a unit is narrower than any
 * doorway, so every door has a step through it.
 */
export const navCellSize = 0.25;

/** One cell of the lot's walkable floor, counted from the lot's north-west corner. */
export type NavCell = {
  readonly col: number;
  readonly row: number;
};

export const navCellKey = (cell: NavCell): string => {
  return `${cell.col},${cell.row}`;
};

export const navCellCentre = (area: Area, cell: NavCell): Vec2 => {
  return {
    x: area.minX + (cell.col + 0.5) * navCellSize,
    z: area.minZ + (cell.row + 0.5) * navCellSize,
  };
};

/** The cell a point stands in, which may lie outside the lot. */
export const navCellAt = (area: Area, point: Vec2): NavCell => {
  return {
    col: Math.floor((point.x - area.minX) / navCellSize),
    row: Math.floor((point.z - area.minZ) / navCellSize),
  };
};

/** Whether a cell is part of the lot's floor. */
export const containsCell = (area: Area, cell: NavCell): boolean => {
  const cols = Math.round((area.maxX - area.minX) / navCellSize);
  const rows = Math.round((area.maxZ - area.minZ) / navCellSize);

  return cell.col >= 0 && cell.col < cols && cell.row >= 0 && cell.row < rows;
};
