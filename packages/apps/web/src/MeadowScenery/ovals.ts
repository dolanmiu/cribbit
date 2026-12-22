import type { Path } from "../building/geometry/polyline";
import type { Vec2 } from "../building/geometry/vec2";
import { hills } from "./sceneryLayout";

/** A path round an oval, all the way back to where it began, or only the `part` of it from `start`. */
export const ovalPath = (
  at: Vec2,
  radiusX: number,
  radiusZ: number,
  start = 0,
  part = 2 * Math.PI,
  sides = 36,
): Path => {
  return Array.from({ length: sides + 1 }, (_, side) => {
    const angle = start + (part * side) / sides;

    return { x: at.x + Math.cos(angle) * radiusX, z: at.z + Math.sin(angle) * radiusZ };
  });
};

/** One terrace of a hill: a lawn held up by a stone wall, wandering in from an oval as hand-built walls do. */
export type Terrace = {
  readonly at: Vec2;
  readonly radiusX: number;
  readonly radiusZ: number;
  readonly top: number;
  /** Where round its edge the wall wanders in, different for every terrace. */
  readonly lean: number;
};

/**
 * How high each terrace stands up its hill, how far across it is, and how far
 * it's set back, from the lowest. Set back unevenly, they read as a hillside
 * somebody has gardened rather than a tiered cake.
 */
const steps = [
  { up: 0.24, across: 1, back: { x: 0, z: 0 } },
  { up: 0.5, across: 0.68, back: { x: -0.18, z: -0.22 } },
  { up: 0.76, across: 0.4, back: { x: -0.3, z: -0.4 } },
];

/** A hill lower than this has only its two lowest terraces, or they'd be steps. */
const tallEnough = 1.5;

type Hill = (typeof hills)[number];

/**
 * A hill as the terraces cut into its dome. The lowest is as wide as the dome
 * is where it meets the ground, which is what walls and critters keep off, and
 * each higher one is set back towards the far side, so the camera sees more
 * lawn than wall.
 */
export const terracesOf = ({ position: [x, y, z], scale: [wide, tall, deep] }: Hill): Terrace[] => {
  const atGround = Math.sqrt(Math.max(0, 1 - (y / tall) ** 2));

  return steps
    .slice(0, y + tall < tallEnough ? 2 : steps.length)
    .map(({ up, across, back }, step) => ({
      at: { x: x + back.x * wide * atGround, z: z + back.z * deep * atGround },
      radiusX: wide * atGround * across,
      radiusZ: deep * atGround * across,
      top: (y + tall) * up,
      lean: x + step * 1.9,
    }));
};

/** How far out of its full oval a terrace's edge is at `angle`: never past it, and in by up to a sixth. */
const reachAt = (lean: number, angle: number): number => {
  return 0.92 + 0.05 * Math.sin(2 * angle + lean) + 0.03 * Math.sin(3 * angle - lean * 1.7);
};

/** The closed path of a terrace's edge, `inset` within it. */
export const terraceEdge = ({ at, radiusX, radiusZ, lean }: Terrace, inset: number): Path => {
  const sides = 48;

  return Array.from({ length: sides + 1 }, (_, side) => {
    // The last point is the first again, to the bit, so the wall closes without a gap.
    const angle = ((side % sides) / sides) * 2 * Math.PI;
    const reach = reachAt(lean, angle);

    return {
      x: at.x + Math.cos(angle) * (radiusX * reach - inset),
      z: at.z + Math.sin(angle) * (radiusZ * reach - inset),
    };
  });
};

/** How high the land is at a place: the top of the highest terrace over it, or `ground`. */
export const landAt = ({ x, z }: Vec2, ground: number): number => {
  return hills
    .flatMap(terracesOf)
    .filter(({ at, radiusX, radiusZ, lean }) => {
      const [across, deep] = [(x - at.x) / radiusX, (z - at.z) / radiusZ];

      return Math.hypot(across, deep) < reachAt(lean, Math.atan2(deep, across));
    })
    .reduce((highest, { top }) => Math.max(highest, top), ground);
};
