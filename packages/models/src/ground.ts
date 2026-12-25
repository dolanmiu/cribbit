import { limits } from "./limits";
import type { IntegerSpec, Optional, ShapeSpec } from "./schema";

/**
 * A point on the ground plane, in world units. Everything stands on the ground
 * or on one of the storeys over it, so stored positions carry two coordinates
 * and, for whatever can be upstairs, its storey beside them. The scene adds the
 * height.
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

/** Which storey something is on. It's left out by anything stored before there was an upstairs. */
export const storeySpec: Optional<IntegerSpec> = {
  kind: "int",
  min: 0,
  max: limits.storey,
  optional: true,
};
