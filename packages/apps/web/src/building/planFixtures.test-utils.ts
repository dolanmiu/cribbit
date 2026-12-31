import {
  type BuildPlan,
  distance,
  emptyPlan,
  type NodeId,
  type OpeningKind,
  type Path,
  type Vec2,
  type WallId,
} from "@punktown/crib/ground";

export const p = (x: number, z: number): Vec2 => {
  return { x, z };
};

/** A closed square path, anticlockwise in x–z, starting and ending at its corner. */
export const square = (x: number, z: number, size: number): Path => {
  return [p(x, z), p(x + size, z), p(x + size, z + size), p(x, z + size), p(x, z)];
};

const isNear = (a: Vec2, b: Vec2): boolean => distance(a, b) < 1e-6;

/** The joint at a place, made if the plan has none there. */
const withNode = (plan: BuildPlan, at: Vec2): readonly [BuildPlan, NodeId] => {
  const found = Object.values(plan.nodes).find((node) => isNear(node.at, at));

  if (found !== undefined) {
    return [plan, found.id];
  }

  const id: NodeId = `n${plan.nextId}`;

  return [{ ...plan, nodes: { ...plan.nodes, [id]: { id, at } }, nextId: plan.nextId + 1 }, id];
};

/**
 * A plan of walls drawn by hand, as cribs from before building was by the
 * block have stored. Each path is a wall for each straight piece of it, and
 * they share a joint only where their ends meet.
 */
export const built = (...paths: readonly Path[]): BuildPlan => {
  return paths
    .flatMap((path) => path.slice(1).map((to, index): Path => [path[index], to]))
    .reduce((plan, path) => {
      const [started, from] = withNode(plan, path[0]);
      const [ended, to] = withNode(started, path[1]);
      const id: WallId = `w${ended.nextId}`;

      return {
        ...ended,
        walls: { ...ended.walls, [id]: { id, from, to, path } },
        nextId: ended.nextId + 1,
      };
    }, emptyPlan);
};

/** The wall running between two points, either way round. */
export const wallBetween = (plan: BuildPlan, a: Vec2, b: Vec2): WallId => {
  const [wall] = Object.values(plan.walls).filter(({ path }) => {
    const [start, end] = [path[0], path[path.length - 1]];

    return (isNear(start, a) && isNear(end, b)) || (isNear(start, b) && isNear(end, a));
  });

  return wall.id;
};

/** Fits a door or a window into a wall. */
export const fitted = (
  plan: BuildPlan,
  wall: WallId,
  kind: OpeningKind,
  offset: number,
): BuildPlan => {
  const id = `o${plan.nextId}`;

  return {
    ...plan,
    openings: { ...plan.openings, [id]: { id, wall, kind, offset } },
    nextId: plan.nextId + 1,
  };
};
