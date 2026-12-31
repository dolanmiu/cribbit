import type { BuildPlan, NodeId } from "@punktown/crib/ground";

/** The joint built first of two, since ids count up and are never reused. */
const older = (a: NodeId, b: NodeId): NodeId => {
  return a.length < b.length || (a.length === b.length && a <= b) ? a : b;
};

/**
 * Which house each joint is part of: everything its walls join up to, however
 * they get there, known by the joint built first. Building on to a house, or
 * joining a newer one to it, then leaves it the same house.
 */
export const housesIn = (plan: BuildPlan): ReadonlyMap<NodeId, NodeId> => {
  const houses = new Map(Object.keys(plan.nodes).map((id) => [id, id]));
  const walls = Object.values(plan.walls);
  let moved = true;

  while (moved) {
    moved = false;

    for (const { from, to } of walls) {
      const [a, b] = [houses.get(from) ?? from, houses.get(to) ?? to];

      if (a !== b) {
        const first = older(a, b);

        houses.set(from, first);
        houses.set(to, first);
        moved = true;
      }
    }
  }

  return houses;
};
