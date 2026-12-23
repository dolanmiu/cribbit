/**
 * A point or direction on the ground plane, in world units. Building happens on
 * the ground, so plans carry two coordinates and the scene adds the height.
 */
export type Vec2 = {
  readonly x: number;
  readonly z: number;
};

export const add = (a: Vec2, b: Vec2): Vec2 => {
  return { x: a.x + b.x, z: a.z + b.z };
};

export const sub = (a: Vec2, b: Vec2): Vec2 => {
  return { x: a.x - b.x, z: a.z - b.z };
};

export const scale = (v: Vec2, factor: number): Vec2 => {
  return { x: v.x * factor, z: v.z * factor };
};

export const dot = (a: Vec2, b: Vec2): number => {
  return a.x * b.x + a.z * b.z;
};

/** The z component of the 3D cross product: positive when `b` turns anticlockwise from `a`. */
export const cross = (a: Vec2, b: Vec2): number => {
  return a.x * b.z - a.z * b.x;
};

export const length = (v: Vec2): number => {
  return Math.hypot(v.x, v.z);
};

export const distance = (a: Vec2, b: Vec2): number => {
  return Math.hypot(a.x - b.x, a.z - b.z);
};

export const lerp = (a: Vec2, b: Vec2, t: number): Vec2 => {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
};

/** A unit vector the same way as `v`, or zero for a zero vector, so callers never divide by zero. */
export const normalise = (v: Vec2): Vec2 => {
  const size = length(v);

  return size === 0 ? { x: 0, z: 0 } : scale(v, 1 / size);
};

/** `v` turned a quarter turn, used for a wall's sideways faces. */
export const perpendicular = (v: Vec2): Vec2 => {
  return { x: -v.z, z: v.x };
};

/** The angle of a direction, measured anticlockwise from +x, in (-π, π]. */
export const heading = (v: Vec2): number => {
  return Math.atan2(v.z, v.x);
};

/** How far a path turns at a joint, from 0 (straight on) to π (doubling back). */
export const turnBetween = (incoming: Vec2, outgoing: Vec2): number => {
  return Math.abs(Math.atan2(cross(incoming, outgoing), dot(incoming, outgoing)));
};
