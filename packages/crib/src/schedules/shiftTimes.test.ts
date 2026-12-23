import { describe, expect, it } from "vitest";

import { lastStart, nextStart } from "./shiftTimes";

const at = (iso: string): number => Date.parse(iso);
const read = (ms: number | null): string | null =>
  ms === null ? null : new Date(ms).toISOString();

const weekdaysAtEight = { days: ["mon", "tue", "wed", "thu", "fri"], times: [8 * 60] } as const;

describe("when a shift starts", () => {
  it("follows the clock on the wall where its person is", () => {
    // A Wednesday, at noon in London and seven in the morning in New York.
    const now = at("2026-12-23T12:00:00Z");

    expect(read(lastStart(weekdaysAtEight, "Europe/London", now))).toBe("2026-12-23T08:00:00.000Z");
    expect(read(nextStart(weekdaysAtEight, "Europe/London", now))).toBe("2026-12-24T08:00:00.000Z");
    expect(read(lastStart(weekdaysAtEight, "America/New_York", now))).toBe(
      "2026-12-22T13:00:00.000Z",
    );
    expect(read(nextStart(weekdaysAtEight, "America/New_York", now))).toBe(
      "2026-12-23T13:00:00.000Z",
    );
  });

  it("passes over the days it isn't on, and counts a start as it comes", () => {
    const saturday = at("2026-12-26T09:00:00Z");
    const onTheDot = at("2026-12-28T08:00:00Z");

    expect(read(lastStart(weekdaysAtEight, "UTC", saturday))).toBe("2026-12-25T08:00:00.000Z");
    expect(read(nextStart(weekdaysAtEight, "UTC", saturday))).toBe("2026-12-28T08:00:00.000Z");
    expect(lastStart(weekdaysAtEight, "UTC", onTheDot)).toBe(onTheDot);
    expect(read(nextStart(weekdaysAtEight, "UTC", onTheDot))).toBe("2026-12-29T08:00:00.000Z");
  });

  it("looks a whole week either way for a shift on one day", () => {
    const wednesdays = { days: ["wed"], times: [8 * 60, 17 * 60] } as const;

    expect(read(lastStart(wednesdays, "UTC", at("2026-12-23T07:00:00Z")))).toBe(
      "2026-12-16T17:00:00.000Z",
    );
    expect(read(nextStart(wednesdays, "UTC", at("2026-12-23T18:00:00Z")))).toBe(
      "2026-12-30T08:00:00.000Z",
    );
  });

  it("keeps its time as the clocks change", () => {
    const daily = { days: ["sat", "sun", "mon"], times: [8 * 60] } as const;

    // London's clocks go forward early on 28 March 2027, and back on 31 October.
    expect(read(nextStart(daily, "Europe/London", at("2027-03-27T12:00:00Z")))).toBe(
      "2027-03-28T07:00:00.000Z",
    );
    expect(read(nextStart(daily, "Europe/London", at("2027-10-30T12:00:00Z")))).toBe(
      "2027-10-31T08:00:00.000Z",
    );
    // Half past one that morning never comes, so it starts once the clocks have moved.
    expect(
      read(nextStart({ days: ["sun"], times: [90] }, "Europe/London", at("2027-03-27T12:00:00Z"))),
    ).toBe("2027-03-28T01:30:00.000Z");
  });

  it("goes by this computer's own clock in a time zone nobody has heard of", () => {
    expect(
      nextStart(weekdaysAtEight, "Meadow/Mossbell", at("2026-12-23T12:00:00Z")),
    ).not.toBeNull();
  });
});
