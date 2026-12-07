import { describe, expect, it } from "vitest";

import { pathLength } from "./polyline";
import { simplifyPath, smoothPath, splitAtCorners } from "./smoothing";
import { distance, turnBetween, type Vec2 } from "./vec2";

const p = (x: number, z: number) => ({ x, z });
const right = Math.PI / 3;

describe("simplifyPath", () => {
  it("irons a wobbly line straight and keeps a real corner", () => {
    const wobbly = [p(0, 0), p(1, 0.05), p(2, -0.04), p(3, 0)];

    expect(simplifyPath(wobbly, 0.1)).toEqual([p(0, 0), p(3, 0)]);
    expect(simplifyPath([p(0, 0), p(2, 0.02), p(2, 2)], 0.1)).toEqual([
      p(0, 0),
      p(2, 0.02),
      p(2, 2),
    ]);
    expect(simplifyPath([p(0, 0), p(1, 1)], 0.1)).toEqual([p(0, 0), p(1, 1)]);
  });
});

describe("splitAtCorners", () => {
  it("splits at sharp turns and keeps gentle bends whole", () => {
    const room = [p(0, 0), p(2, 0), p(2, 2), p(0, 2)];
    const bend = [p(0, 0), p(2, 0), p(4, 0.5)];

    expect(splitAtCorners(room, right, 0.4)).toEqual([
      [p(0, 0), p(2, 0)],
      [p(2, 0), p(2, 2)],
      [p(2, 2), p(0, 2)],
    ]);
    expect(splitAtCorners(bend, right, 0.4)).toEqual([bend]);
  });

  it("lets go of a corner that would leave a sliver", () => {
    const hook = [p(0, 0), p(2, 0), p(2, 0.2)];
    const flick = [p(0, 0), p(0.2, 0), p(0.2, 2)];

    expect(splitAtCorners(hook, right, 0.4)).toEqual([hook]);
    expect(splitAtCorners(flick, right, 0.4)).toEqual([flick]);
  });
});

describe("smoothPath", () => {
  it("leaves a straight line as its two ends", () => {
    expect(smoothPath([p(0, 0), p(3, 0)], 0.2, false)).toEqual([p(0, 0), p(3, 0)]);
  });

  it("curves through every point, sampled about `spacing` apart", () => {
    const points = [p(0, 0), p(2, 1), p(4, 0)];
    const curve = smoothPath(points, 0.2, false);

    for (const point of points) {
      expect(curve.some((sample) => distance(sample, point) < 1e-9)).toBe(true);
    }

    expect(curve.length).toBeGreaterThan(20);
    expect(pathLength(curve)).toBeGreaterThan(pathLength(points));
  });

  it("smooths the seam of a closed loop like the rest of it", () => {
    const loop = [p(1, 0), p(0, 1), p(-1, 0), p(0, -1), p(1, 0)];
    const ring = smoothPath(loop, 0.1, true);
    const turnAt = (before: Vec2, at: Vec2, after: Vec2) =>
      turnBetween(
        { x: at.x - before.x, z: at.z - before.z },
        { x: after.x - at.x, z: after.z - at.z },
      );
    const turns = ring.slice(1, -1).map((at, index) => turnAt(ring[index], at, ring[index + 2]));
    const seam = turnAt(ring[ring.length - 2], ring[0], ring[1]);

    expect(ring[0]).toEqual(ring[ring.length - 1]);
    expect(seam).toBeLessThanOrEqual(Math.max(...turns) + 1e-9);
  });
});
