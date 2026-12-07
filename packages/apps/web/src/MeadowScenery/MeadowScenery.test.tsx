import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import { named } from "../sceneQueries.test-utils";
import { MeadowScenery } from "./MeadowScenery";
import { treePositions } from "./sceneryLayout";

describe("MeadowScenery", () => {
  it("plants the cottage, the bunny and every tree from the layout", async () => {
    const renderer = await ReactThreeTestRenderer.create(<MeadowScenery />);
    const meadow = renderer.scene.find(named("meadow"));

    expect(meadow.findAll(named("cottage"))).toHaveLength(1);
    expect(meadow.findAll(named("bunny"))).toHaveLength(1);
    const cones = meadow.findAll(
      (node) =>
        (node.instance as { geometry?: { type: string } }).geometry?.type === "ConeGeometry",
    );

    // Each tree is a trunk under two stacked cones.
    expect(cones).toHaveLength(treePositions.length * 2);
  });
});
