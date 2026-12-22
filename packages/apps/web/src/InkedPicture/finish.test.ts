import { describe, expect, it } from "vitest";

import { finishes, freshPace, type Pace, pacedBy } from "./finish";

const after = (pace: Pace, seconds: number, framesPerSecond: number): Pace => {
  return Array.from({ length: Math.ceil(seconds * framesPerSecond) }).reduce<Pace>(
    (now) => pacedBy(now, 1 / framesPerSecond),
    pace,
  );
};

describe("pacedBy", () => {
  it("keeps the best finish for a computer that keeps up", () => {
    expect(after(freshPace, 20, 60).finish).toBe(0);
    expect(after(freshPace, 20, 30).finish).toBe(0);
  });

  it("forgives slow frames while the shaders are being prepared", () => {
    const started = after(freshPace, 1.4, 5);

    expect(after(started, 10, 60).finish).toBe(0);
  });

  it("gives up one finish at a time while it can't keep up, and stops at the plainest", () => {
    expect(after(freshPace, 4, 10).finish).toBe(1);
    expect(after(freshPace, 60, 10).finish).toBe(finishes.length - 1);
  });

  it("stays with what it can manage once it keeps up", () => {
    const slow = after(freshPace, 4, 10);

    expect(after(slow, 20, 60).finish).toBe(slow.finish);
  });

  it("doesn't take coming back to a tab for a slow frame", () => {
    const busy = after(freshPace, 2.5, 60);

    expect(after(pacedBy(busy, 40), 20, 60).finish).toBe(0);
  });
});
