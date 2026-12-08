import { describe, expect, it } from "vitest";

import { finishedWhen } from "./finishedWhen";

describe("finishedWhen", () => {
  it("says when work finished as a person would", () => {
    const now = new Date(2026, 11, 8, 9, 0).getTime();

    expect(finishedWhen(new Date(2026, 11, 8, 0, 30).getTime(), now)).toBe("today");
    expect(finishedWhen(new Date(2026, 11, 7, 23, 50).getTime(), now)).toBe("yesterday");
    expect(finishedWhen(new Date(2026, 11, 4, 12, 0).getTime(), now)).toBe("4 days ago");
  });
});
