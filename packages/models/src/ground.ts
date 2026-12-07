import { limits } from "./limits";
import type { ShapeSpec } from "./schema";

/**
 * A point on the ground plane, in world units. Everything stands on the ground,
 * so stored positions carry two coordinates and the scene adds the height.
 */
export type GroundPoint = {
  readonly x: number;
  readonly z: number;
};

export const groundPointSpec: ShapeSpec<GroundPoint> = {
  kind: "shape",
  fields: {
    x: { kind: "number", min: -limits.ground, max: limits.ground },
    z: { kind: "number", min: -limits.ground, max: limits.ground },
  },
};
