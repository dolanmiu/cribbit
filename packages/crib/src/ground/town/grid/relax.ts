import type { Vec2 } from "../../geometry/vec2";
import type { Area } from "../../lot/lot";
import type { Mesh } from "./triangles";

/** How far each point moves towards where its plots want it, each round. */
const give = 0.5;

const quarterTurned = ({ x, z }: Vec2): Vec2 => ({ x: -z, z: x });
const quarterTurnedBack = ({ x, z }: Vec2): Vec2 => ({ x: z, z: -x });

const turnedBack = (from: Vec2, times: number): Vec2 => {
  return Array.from({ length: times }).reduce<Vec2>(quarterTurnedBack, from);
};

/**
 * Where a plot's corners would be if it were a true square of the wanted size,
 * turned to lie as near them as it can: each corner is turned back onto the
 * first, and their average is the square's own first corner.
 */
const squareNear = (corners: readonly Vec2[], reach: number): Vec2[] => {
  const middle = {
    x: corners.reduce((sum, { x }) => sum + x, 0) / 4,
    z: corners.reduce((sum, { z }) => sum + z, 0) / 4,
  };
  const first = corners
    .map(({ x, z }, index) => turnedBack({ x: x - middle.x, z: z - middle.z }, index))
    .reduce((sum, { x, z }) => ({ x: sum.x + x, z: sum.z + z }), { x: 0, z: 0 });
  const scale = reach / Math.sqrt(first.x * first.x + first.z * first.z);
  let arm = { x: first.x * scale, z: first.z * scale };

  return corners.map(() => {
    const corner = { x: middle.x + arm.x, z: middle.z + arm.z };

    arm = quarterTurned(arm);

    return corner;
  });
};

/**
 * Eases a mesh of four-sided faces over `rounds` until each is near enough a
 * square, all of a size, so plots are fair to build on wherever they fall.
 * Points along `area`'s edge only slide along it. There's no trigonometry in
 * it, so every computer gets the same grid to the last digit.
 */
export const relaxed = ({ points, faces }: Mesh, area: Area, rounds: number): Mesh => {
  const plotArea = ((area.maxX - area.minX) * (area.maxZ - area.minZ)) / faces.length;
  const reach = Math.sqrt(plotArea / 2);
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  const held = points.map(({ x, z }) => ({
    x: near(x, area.minX) || near(x, area.maxX),
    z: near(z, area.minZ) || near(z, area.maxZ),
  }));
  const at = points.map((point) => ({ ...point }));

  for (let round = 0; round < rounds; round += 1) {
    const pull = at.map(() => ({ x: 0, z: 0, plots: 0 }));

    for (const face of faces) {
      const corners = face.map((corner) => at[corner]);

      squareNear(corners, reach).forEach((wanted, index) => {
        const sum = pull[face[index]];

        sum.x += wanted.x - corners[index].x;
        sum.z += wanted.z - corners[index].z;
        sum.plots += 1;
      });
    }

    at.forEach((point, index) => {
      const { x, z, plots } = pull[index];

      point.x += held[index].x ? 0 : (x / plots) * give;
      point.z += held[index].z ? 0 : (z / plots) * give;
    });
  }

  return { points: at, faces };
};
