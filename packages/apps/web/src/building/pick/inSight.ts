import { type HomePlan, housesOf, meadowGrid, plotAt, type Vec2 } from "@punktown/crib/ground";

import { builtShapes } from "./pickTarget";
import { enterPrism, type Vec3 } from "./prism";

/** Which parts of somebody have to be seen: their middle, and either side of it. */
const sidesSeen = [0, -0.2, 0.2] as const;

/**
 * Whether somebody standing at `at`, their middle `height` up, can be seen
 * from anywhere the camera might go, past everything that's built. The house
 * they're in doesn't hide them, since it opens up to show them.
 */
export const inSightFrom = (
  home: HomePlan,
  at: Vec2,
  height: number,
): ((eye: readonly [number, number, number]) => boolean) => {
  const plot = plotAt(meadowGrid, at)?.id ?? null;
  const house = housesOf(meadowGrid, home.town).find(
    ({ plots }) => plot !== null && plots.includes(plot),
  );
  const shapes = builtShapes(home, (each) => house?.plots.includes(each) ?? false);

  return ([x, y, z]) => {
    const from: Vec3 = { x, y, z };
    const [along, ahead] = [at.x - x, at.z - z];
    const level = Math.hypot(along, ahead) || 1;

    return sidesSeen.every((side) => {
      const to = { x: at.x + (ahead / level) * side, z: at.z - (along / level) * side };
      const way = { x: to.x - x, y: height - y, z: to.z - z };

      // The line of sight is as long as it is to them, so anything met before 1 is in the way.
      return shapes.every((shape) => (enterPrism({ from, way }, shape)?.away ?? 1) >= 1);
    });
  };
};
