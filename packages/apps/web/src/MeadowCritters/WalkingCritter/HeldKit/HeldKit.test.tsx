import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import { named } from "../../../sceneQueries.test-utils";
import { Freshness } from "../Freshness/Freshness";
import { HeldKit } from "./HeldKit";

describe("HeldKit", () => {
  it.each([
    ["dry", "towel on head"],
    ["brush", "toothbrush"],
    ["cue", "pool cue"],
  ] as const)("gives a critter at the %s step its %s", async (pose, kit) => {
    const renderer = await ReactThreeTestRenderer.create(<HeldKit pose={pose} species="bear" />);

    expect(renderer.scene.findAll(named(kit))).toHaveLength(1);
  });

  it("gives it nothing for anything else", async () => {
    const renderer = await ReactThreeTestRenderer.create(<HeldKit pose="desk" species="bear" />);

    expect(renderer.scene.children).toHaveLength(0);
  });
});

describe("Freshness", () => {
  it.each([
    ["grubby", "stink"],
    ["fresh", "sparkles"],
  ] as const)("shows a %s critter's %s", async (aura, shown) => {
    const renderer = await ReactThreeTestRenderer.create(
      <Freshness aura={aura} species="rabbit" still />,
    );

    expect(renderer.scene.findAll(named(shown))).toHaveLength(1);
  });
});
