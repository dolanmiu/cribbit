import { describe, expect, it } from "vitest";

import { findCritter } from "./critter";
import { sampleCritters } from "./sampleCritters";

describe("findCritter", () => {
  it("finds a resident by id", () => {
    expect(findCritter(sampleCritters, "clover").name).toBe("Clover");
  });

  it("falls back to the first resident when the id has left the household", () => {
    expect(findCritter(sampleCritters, "nobody").name).toBe("Pip");
  });
});
