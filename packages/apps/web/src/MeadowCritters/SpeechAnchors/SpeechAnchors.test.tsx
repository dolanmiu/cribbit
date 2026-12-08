import ReactThreeTestRenderer from "@react-three/test-renderer";
import { describe, expect, it } from "vitest";

import { SpeechAnchors } from "./SpeechAnchors";

describe("SpeechAnchors", () => {
  it("moves each bubble over its critter's head, and hides one whose critter isn't there", async () => {
    const over = document.createElement("li");
    const lost = document.createElement("li");
    const renderer = await ReactThreeTestRenderer.create(
      <SpeechAnchors
        bubbles={
          new Map([
            ["pip", over],
            ["moss", lost],
          ])
        }
        critters={[{ id: "pip", species: "frog" }]}
        whereabouts={new Map([["pip", { x: 1, z: 2 }]])}
      />,
    );

    await renderer.advanceFrames(1, 0.016);

    expect(over.style.visibility).toBe("visible");
    expect(over.style.transform).toMatch(/^translate\(-?[\d.]+px, -?[\d.]+px\)$/u);
    expect(lost.style.visibility).toBe("hidden");
  });
});
