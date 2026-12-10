import ReactThreeTestRenderer from "@react-three/test-renderer";
import type { DirectionalLight } from "three";
import { afterEach, describe, expect, it, vi } from "vitest";

import { named } from "../sceneQueries.test-utils";
import { MeadowScenery } from "./MeadowScenery";
import { treePositions } from "./sceneryLayout";

afterEach(() => {
  vi.useRealTimers();
});

describe("MeadowScenery", () => {
  it("plants every tree from the layout", async () => {
    const renderer = await ReactThreeTestRenderer.create(<MeadowScenery timeZone={null} />);
    const meadow = renderer.scene.find(named("meadow"));
    const cones = meadow.findAll(
      (node) =>
        (node.instance as { geometry?: { type: string } }).geometry?.type === "ConeGeometry",
    );

    // Each tree is a trunk under two stacked cones.
    expect(cones).toHaveLength(treePositions.length * 2);
  });

  it("lights the meadow for the time of day where its owner is", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.UTC(2026, 11, 10, 13, 0));

    const sunlightIn = async (timeZone: string): Promise<number> => {
      const renderer = await ReactThreeTestRenderer.create(<MeadowScenery timeZone={timeZone} />);

      return (renderer.scene.find(named("sunlight")).instance as DirectionalLight).intensity;
    };

    expect(await sunlightIn("Europe/London")).toBe(1.8);
    expect(await sunlightIn("Asia/Tokyo")).toBe(0.8);
  });
});
