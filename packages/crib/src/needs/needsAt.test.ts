import { describe, expect, it } from "vitest";

import { sampleCrib } from "../sampleCrib.test-utils";
import { needsAt } from "./needsAt";
import { passMinute } from "./passMinute";

describe("needsAt", () => {
  it("lives through every minute since the needs were stored", () => {
    const [pip] = sampleCrib().critters;
    const stored = { levels: pip.needs.levels, tending: pip.needs.tending };
    const twoMinutesOn = passMinute(
      passMinute(stored, pip.status, "anytime"),
      pip.status,
      "anytime",
    );

    expect(needsAt({ ...pip.needs, minute: 100 }, pip.status, 102, "anytime")).toEqual(
      twoMinutesOn,
    );
    expect(needsAt({ ...pip.needs, minute: 100 }, pip.status, 100, "anytime")).toEqual(stored);
  });
});
