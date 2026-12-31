import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import { emptyPlan, householdScale, yardOf } from "@punktown/crib/ground";
import { nearPlots, townWith } from "@punktown/crib/testing/sampleTown";

import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { poolWater } from "../../FurnitureModel/PlayPieces/SwimmingPool";
import { sceneLevels } from "../../sceneLevels";
import { named } from "../../sceneQueries.test-utils";
import { PlayTime } from "./PlayTime";

/** A small island, and a place in the water off its shore. */
const town = townWith({}, [], nearPlots.slice(0, 40));
const [inTheSea] = yardOf({ town, drawn: emptyPlan }, [], 1).swimming;

const placedAt = (
  id: string,
  pose: PlacedCritter["pose"],
  furnitureId: string | null,
): PlacedCritter => ({
  id,
  place: furnitureId === null ? "need" : "furniture",
  pose,
  spot: furnitureId === null && pose === "swim" ? inTheSea : { x: 2.8, z: -4.6 },
  facing: 0,
  rise: furnitureId === null ? 0 : -0.36,
  furnitureId,
  holding: null,
  step: null,
});

describe("PlayTime", () => {
  it("ripples the water round each critter swimming, and nobody else", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <PlayTime
        places={[
          placedAt("pip", "swim", "pool-1"),
          placedAt("moss", "swim", null),
          placedAt("fern", "cue", "table-1"),
        ]}
        still
        town={town}
        whereabouts={new Map()}
      />,
    );

    expect(renderer.scene.findAll(named("swimming pip"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("swimming moss"))).toHaveLength(1);
    expect(renderer.scene.findAll(named("swimming fern"))).toHaveLength(0);
    expect(renderer.scene.findAll(named("ripples"))).toHaveLength(2);
  });

  it("lays the ripples on the pool's water, or on the sea's where it swims", async () => {
    const renderer = await ReactThreeTestRenderer.create(
      <PlayTime
        places={[placedAt("pip", "swim", "pool-1"), placedAt("moss", "swim", null)]}
        still
        town={town}
        whereabouts={new Map()}
      />,
    );
    const heightOf = (id: string): number =>
      renderer.scene.findAll(named(`swimming ${id}`))[0].children[0].instance.position.y;

    // Just over the water, so the rings lie on it rather than in it.
    const justOver = (water: number) => (height: number) => height > water && height < water + 0.02;

    expect(justOver(sceneLevels.furniture + poolWater * householdScale)(heightOf("pip"))).toBe(
      true,
    );
    expect(justOver(sceneLevels.sea)(heightOf("moss"))).toBe(true);
  });

  it("shows a critter's ripples only once it's in the water", async () => {
    const whereabouts = new Map([["pip", { x: 0, z: 0 }]]);
    const renderer = await ReactThreeTestRenderer.create(
      <PlayTime
        places={[placedAt("pip", "swim", "pool-1")]}
        still
        town={town}
        whereabouts={whereabouts}
      />,
    );
    const [swim] = renderer.scene.findAll(named("swimming pip"));

    await renderer.advanceFrames(1, 0.016);

    expect(swim.instance.visible).toBe(false);

    whereabouts.set("pip", { x: 2.8, z: -4.6 });
    await renderer.advanceFrames(1, 0.016);

    expect(swim.instance.visible).toBe(true);
  });
});
