import { type Path, pathLength, slicePath } from "../geometry/polyline";
import { add, distance, sub, type Vec2 } from "../geometry/vec2";
import { openingSpan } from "../openings/openingFit";
import { openingSpecs } from "../openings/openingKind";
import { type BuildPlan, openingsOn, type Wall } from "../plan/buildPlan";

/** A straight piece of wall nobody can step across, or of shore nobody steps off if they can help it. */
export type NavBlocker = {
  readonly from: Vec2;
  readonly to: Vec2;
  /** Whether it's only the water's edge, which a critter crosses, swimming, where there's no way round. */
  readonly shore?: true;
  /** Whether it's only the room critters like to leave beside a wall, which they squeeze into if they must. */
  readonly room?: true;
};

const piecesOf = (path: Path): NavBlocker[] => {
  return path.slice(1).map((to, index) => ({ from: path[index], to }));
};

/**
 * The stretches of a wall there's no way through, `into` further into each of
 * its doorways than they really come. Doors let people through and windows do
 * not, as `openingSpecs` says, so navigation never needs to know about
 * fittings itself.
 */
const solidParts = (plan: BuildPlan, wall: Wall, into = 0): Path[] => {
  const gaps = openingsOn(plan, wall.id)
    .filter((opening) => openingSpecs[opening.kind].passable)
    .map((opening) => openingSpan(opening.kind, opening.offset))
    .flatMap(([from, to]) => [from + into, to - into]);
  const edges = [0, ...gaps, pathLength(wall.path)];

  return edges
    .filter((_, index) => index % 2 === 0)
    .map((from, index) => slicePath(wall.path, from, edges[index * 2 + 1]));
};

/** Every stretch of wall that stops a step, with the gaps of passable fittings left out. */
export const navBlockers = (plan: BuildPlan): NavBlocker[] => {
  return Object.values(plan.walls).flatMap((wall) => solidParts(plan, wall).flatMap(piecesOf));
};

/**
 * How much of the room beside a wall is kept past its ends as well. All of it
 * would close the doorways next to a corner.
 */
const pastEnds = 0.4;

/**
 * The room beside every wall that a critter keeps out of as it walks, so it
 * goes past walls and through the middle of doorways rather than brushing
 * through the brickwork: a line `room` off each face of a wall, closed off at
 * its doorways, which are taken to be narrower by `jamb` on each side.
 */
export const roomBlockers = (plan: BuildPlan, room: number, jamb: number): NavBlocker[] => {
  return Object.values(plan.walls).flatMap((wall) => {
    const parts = solidParts(plan, wall, jamb).map((path) =>
      piecesOf(path).filter(({ from, to }) => distance(from, to) > 1e-6),
    );

    return parts.flatMap((pieces, part) =>
      pieces.flatMap(({ from, to }, index): NavBlocker[] => {
        const long = distance(from, to);
        const on = { x: ((to.x - from.x) / long) * room, z: ((to.z - from.z) / long) * room };
        const aside = { x: -on.z, z: on.x };
        const [isFirst, isLast] = [index === 0, index === pieces.length - 1];
        // A little past the ends of the wall itself too, for turning its corners.
        const past = { x: on.x * pastEnds, z: on.z * pastEnds };
        const start = isFirst && part === 0 ? sub(from, past) : from;
        const end = isLast && part === parts.length - 1 ? add(to, past) : to;
        const across = (at: Vec2) =>
          ({ from: add(at, aside), to: sub(at, aside), room: true }) as const;

        return [
          { from: add(start, aside), to: add(end, aside), room: true },
          { from: sub(start, aside), to: sub(end, aside), room: true },
          ...(isFirst ? [across(start)] : []),
          ...(isLast ? [across(end)] : []),
        ];
      }),
    );
  });
};
