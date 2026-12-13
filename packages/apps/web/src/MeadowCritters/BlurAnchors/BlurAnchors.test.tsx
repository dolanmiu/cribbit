import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { BlurAnchors } from "./BlurAnchors";

const placedAt = (id: string, pose: PlacedCritter["pose"]): PlacedCritter => ({
  id,
  place: "furniture",
  pose,
  spot: { x: 1, z: 2 },
  facing: 0,
  rise: 0,
  furnitureId: "f1",
  holding: null,
  step: null,
});

describe("BlurAnchors", () => {
  it("blurs a critter in the shower once it's in, and nobody else", async () => {
    const showering = document.createElement("li");
    const walkingIn = document.createElement("li");
    const brushing = document.createElement("li");
    const renderer = await ReactThreeTestRenderer.create(
      <BlurAnchors
        blurs={
          new Map([
            ["pip", showering],
            ["moss", walkingIn],
            ["fern", brushing],
          ])
        }
        critters={[
          { id: "pip", species: "rabbit" },
          { id: "moss", species: "bear" },
          { id: "fern", species: "frog" },
        ]}
        places={[placedAt("pip", "shower"), placedAt("moss", "soak"), placedAt("fern", "brush")]}
        whereabouts={
          new Map([
            ["pip", { x: 1, z: 2 }],
            ["moss", { x: 3, z: 4 }],
            ["fern", { x: 1, z: 2 }],
          ])
        }
      />,
    );

    await renderer.advanceFrames(1, 0.016);

    expect(showering.dataset.shown).toBe("true");
    expect(showering.style.transform).toMatch(/^translate\(-?[\d.]+px, -?[\d.]+px\)$/u);
    expect(showering.style.getPropertyValue("--blur-size")).toMatch(/^\d+px$/u);
    expect(walkingIn.dataset.shown).toBe("false");
    expect(brushing.dataset.shown).toBe("false");
  });
});
