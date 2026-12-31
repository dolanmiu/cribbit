import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { InstancedMesh } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { named } from "../../sceneQueries.test-utils";
import type { Building } from "../../town/raiseTown";
import type { Opening } from "../openHouses";
import { WindWheels } from "./WindWheels";

vi.mock("../../usePrefersReducedMotion", () => ({
  usePrefersReducedMotion: () => motion.reduced,
}));

const motion = vi.hoisted(() => ({ reduced: false }));

const building: Building = {
  id: "house 1",
  opensWith: ["house 1"],
  key: "",
  raise: vi.fn(),
  smoking: [],
  turning: [{ at: [1, 5, 2], size: 0.7 }],
};
const inside: Opening = { floor: 0, capped: false };

const drawWheels = async (openingOf: () => Opening | null, buildings = [building]) => {
  const renderer = await ReactThreeTestRenderer.create(
    <WindWheels buildings={buildings} openingOf={openingOf} />,
  );
  const placed = () =>
    Array.from(
      (renderer.scene.find(named("wind wheels")).instance as unknown as InstancedMesh)
        .instanceMatrix.array,
    );

  return { renderer, placed };
};

describe("WindWheels", () => {
  afterEach(() => {
    motion.reduced = false;
  });

  it("turns each wheel on the spot as time goes by", async () => {
    const { renderer, placed } = await drawWheels(() => null);
    const before = placed();

    await renderer.advanceFrames(5, 0.1);

    expect(placed()).not.toEqual(before);
    expect(placed().slice(12, 15)).toEqual([1, 5, 2]);
  });

  it("holds them still for anyone who'd rather nothing moved", async () => {
    motion.reduced = true;

    const { renderer, placed } = await drawWheels(() => null);
    const before = placed();

    await renderer.advanceFrames(5, 0.1);

    expect(placed()).toEqual(before);
  });

  it("takes a wheel away with the roof under it while its house is open", async () => {
    const { renderer, placed } = await drawWheels(() => inside);

    await renderer.advanceFrames(1, 0.1);

    expect(
      placed()
        .slice(0, 12)
        .every((part) => part === 0),
    ).toBe(true);
  });

  it("draws nothing where there are none", async () => {
    const { renderer } = await drawWheels(() => null, [{ ...building, turning: [] }]);

    expect(renderer.scene.children).toEqual([]);
  });
});
