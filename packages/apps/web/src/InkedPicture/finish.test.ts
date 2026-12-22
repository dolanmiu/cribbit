import { describe, expect, it } from "vitest";

import { finishes, openingPace, type Pace, pacedBy } from "./finish";

const plainest = finishes.length - 1;
const onCard = openingPace("ANGLE (Apple, ANGLE Metal Renderer: Apple M3, Unspecified Version)");

const after = (pace: Pace, seconds: number, framesPerSecond: number): Pace => {
  return Array.from({ length: Math.ceil(seconds * framesPerSecond) }).reduce<Pace>(
    (now) => pacedBy(now, 1 / framesPerSecond),
    pace,
  );
};

describe("openingPace", () => {
  it("starts with the best finish on a graphics card, and the plainest without one", () => {
    expect(onCard.finish).toBe(0);
    expect(
      openingPace("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)")
        .finish,
    ).toBe(plainest);
    expect(openingPace("llvmpipe, or similar").finish).toBe(plainest);
  });
});

describe("pacedBy", () => {
  it("keeps the best finish for a computer that keeps up", () => {
    expect(after(onCard, 20, 60).finish).toBe(0);
    expect(after(onCard, 20, 30).finish).toBe(0);
  });

  it("forgives slow frames while the shaders are being prepared", () => {
    const started = after(onCard, 1.4, 5);

    expect(after(started, 10, 60).finish).toBe(0);
  });

  it("gives up one finish at a time while it can't keep up, and stops at the plainest", () => {
    expect(after(onCard, 4, 10).finish).toBe(1);
    expect(after(onCard, 60, 10).finish).toBe(plainest);
  });

  it("stays with what it can manage once it keeps up", () => {
    const slow = after(onCard, 4, 10);

    expect(after(slow, 20, 60).finish).toBe(slow.finish);
  });

  it("doesn't take coming back to a tab for a slow frame", () => {
    const busy = after(onCard, 2.5, 60);

    expect(after(pacedBy(busy, 40), 20, 60).finish).toBe(0);
  });

  it("eases off at once for a computer that takes seconds over every frame", () => {
    expect(after(onCard, 12, 0.5).finish).toBe(plainest);
  });
});
