import { describe, expect, it } from "vitest";

import {
  dragged,
  eased,
  eyeOf,
  homeFor,
  homeOrbit,
  lens,
  type Orbit,
  pushed,
  scrolled,
  turned,
  zoomed,
} from "./orbit";

const still = { right: 0, ahead: 0, round: 0, out: 0 };

/** Looking along -z from the south, so right on the screen is +x and up it is -z. */
const facingNorth: Orbit = { x: 0, z: 0, turn: 0, tilt: Math.PI / 4, away: 20 };

const distanceToTarget = (orbit: Orbit): number => {
  const [x, y, z] = eyeOf(orbit);

  return Math.hypot(x - orbit.x, y, z - orbit.z);
};

describe("eyeOf", () => {
  it("stands as far off as the view says, whichever way round it is", () => {
    expect(distanceToTarget(homeOrbit)).toBeCloseTo(homeOrbit.away, 10);
    expect(distanceToTarget({ ...homeOrbit, turn: 4, tilt: 1.2 })).toBeCloseTo(homeOrbit.away, 10);
  });

  it("stands south of what it looks at with no turn, and above it", () => {
    const [x, y, z] = eyeOf(facingNorth);

    expect(x).toBeCloseTo(0, 10);
    expect(y).toBeCloseTo(z, 10);
    expect(z).toBeGreaterThan(0);
  });
});

describe("turned", () => {
  it("turns and tilts without moving off what it looks at", () => {
    const after = turned(facingNorth, 100, 40);

    expect(after).toMatchObject({ x: 0, z: 0, away: 20 });
    expect(after.turn).toBeLessThan(0);
    expect(after.tilt).toBeGreaterThan(facingNorth.tilt);
  });

  it("stops short of the ground and of straight overhead", () => {
    const { tilt: lowest } = turned(facingNorth, 0, -10_000);
    const { tilt: highest } = turned(facingNorth, 0, 10_000);

    expect(lowest).toBeGreaterThan(0);
    expect(highest).toBeLessThan(Math.PI / 2);
  });
});

describe("dragged", () => {
  it("keeps the ground under the pointer, so the view moves the other way", () => {
    const height = 600;
    const after = dragged(facingNorth, 60, 0, height);
    const unitsAcross = 2 * facingNorth.away * Math.tan((lens * Math.PI) / 360) * (60 / height);

    expect(after.x).toBeCloseTo(-unitsAcross, 10);
    expect(after.z).toBeCloseTo(0, 10);
    expect(dragged(facingNorth, 0, 60, height).z).toBeLessThan(0);
  });

  it("slides along the screen however far round the view is", () => {
    const after = dragged({ ...facingNorth, turn: Math.PI / 2 }, 60, 0, 600);

    expect(after.x).toBeCloseTo(0, 10);
    expect(after.z).toBeGreaterThan(0);
  });

  it("never looks off the island", () => {
    const far = dragged(facingNorth, -100_000, -100_000, 600);

    expect(Math.abs(far.x)).toBeLessThanOrEqual(15);
    expect(Math.abs(far.z)).toBeLessThanOrEqual(11);
  });
});

describe("scrolled and zoomed", () => {
  it("draws back scrolling down and comes in scrolling up, the same amount each way", () => {
    const out = scrolled(facingNorth, 120);

    expect(out.away).toBeGreaterThan(facingNorth.away);
    expect(scrolled(out, -120).away).toBeCloseTo(facingNorth.away, 10);
  });

  it("stops where a critter fills the screen and where the island is small", () => {
    expect(zoomed(facingNorth, 0.001).away).toBe(6);
    expect(zoomed(facingNorth, 1000).away).toBe(72);
  });
});

describe("pushed", () => {
  it("goes across, ahead, round and in as the keys ask", () => {
    expect(pushed(facingNorth, { ...still, right: 1 }, 0.1).x).toBeGreaterThan(0);
    expect(pushed(facingNorth, { ...still, ahead: 1 }, 0.1).z).toBeLessThan(0);
    expect(pushed(facingNorth, { ...still, round: 1 }, 0.1).turn).toBeGreaterThan(0);
    expect(pushed(facingNorth, { ...still, out: -1 }, 0.1).away).toBeLessThan(20);
  });

  it("goes no faster on a diagonal", () => {
    const along = pushed(facingNorth, { ...still, right: 1 }, 0.1);
    const aslant = pushed(facingNorth, { ...still, right: 1, ahead: 1 }, 0.1);

    expect(Math.hypot(aslant.x, aslant.z)).toBeCloseTo(along.x, 10);
  });
});

describe("eased", () => {
  it("gets as far in one long frame as in two short ones", () => {
    const to = { ...facingNorth, x: 5, turn: 1 };
    const once = eased(facingNorth, to, 0.032);
    const twice = eased(eased(facingNorth, to, 0.016), to, 0.016);

    expect(once.x).toBeCloseTo(twice.x, 10);
    expect(once.x).toBeGreaterThan(0);
    expect(once.x).toBeLessThan(5);
  });
});

describe("homeFor", () => {
  it("opens the same on any wide screen, and further off on a tall one", () => {
    expect(homeFor(1440, 900)).toEqual(homeOrbit);
    expect(homeFor(390, 844).away).toBeGreaterThan(homeOrbit.away);
    expect(homeFor(0, 0).away).toBeGreaterThanOrEqual(homeOrbit.away);
  });
});
