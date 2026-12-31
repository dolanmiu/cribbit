import { describe, expect, it } from "vitest";

import type { CritterNeeds, NeedKind } from "@punktown/crib";

import { auraOf } from "./aura";

const withHygiene = (hygiene: number, tending: NeedKind | null = null): CritterNeeds => ({
  levels: { hunger: 70, energy: 70, fun: 70, social: 70, hygiene, comfort: 70 },
  tending,
});

describe("auraOf", () => {
  it("trails stink once a critter's grubby, and sparkles just after a wash", () => {
    expect(auraOf(withHygiene(12))).toBe("grubby");
    expect(auraOf(withHygiene(60))).toBeNull();
    expect(auraOf(withHygiene(94))).toBe("fresh");
  });

  it("has neither while it's washing, when the bathroom shows it", () => {
    expect(auraOf(withHygiene(12, "hygiene"))).toBeNull();
    expect(auraOf(withHygiene(94, "hygiene"))).toBeNull();
  });
});
