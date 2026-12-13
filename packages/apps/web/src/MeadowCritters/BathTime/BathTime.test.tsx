import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { named } from "../../sceneQueries.test-utils";
import { BathTime } from "./BathTime";

const placedAt = (id: string, pose: PlacedCritter["pose"]): PlacedCritter => ({
  id,
  place: "furniture",
  pose,
  spot: { x: 1, z: 2 },
  facing: 0,
  rise: 0.04,
  furnitureId: "f1",
  holding: null,
  step: null,
});

const critters = [
  { id: "pip", species: "rabbit" },
  { id: "moss", species: "bear" },
  { id: "fern", species: "frog" },
] as const;

describe("BathTime", () => {
  it("runs the water, suds and steam for each critter washing, and nobody else", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <BathTime
        critters={critters}
        places={[placedAt("pip", "shower"), placedAt("moss", "soak"), placedAt("fern", "desk")]}
        still={false}
        whereabouts={new Map()}
      />,
    );

    expect(renderer.scene.findAll(named("washing pip"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("shower spray"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("suds shower"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("suds bath"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("steam"))).toHaveLength(2);
    expect(renderer.scene.findAll(named("washing fern"))).toHaveLength(0);
  });

  it("shows a critter's wash only once it has got there", async () => {
    const whereabouts = new Map([["pip", { x: 4, z: 4 }]]);
    const renderer = await ReactThreeTestRenderer.create(
      <BathTime
        critters={critters}
        places={[placedAt("pip", "shower")]}
        still
        whereabouts={whereabouts}
      />,
    );
    const [wash] = renderer.scene.findAll(named("washing pip"));

    await renderer.advanceFrames(1, 0.016);

    expect(wash.instance.visible).toBe(false);

    whereabouts.set("pip", { x: 1, z: 2 });
    await renderer.advanceFrames(1, 0.016);

    expect(wash.instance.visible).toBe(true);
  });
});
