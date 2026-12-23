import { describe, expect, it } from "vitest";

import { shiftWords, startWords } from "./shiftWords";

const weekday = ["mon", "tue", "wed", "thu", "fri"] as const;
const hourly = Array.from({ length: 9 }, (_, index) => (9 + index) * 60);

describe("shiftWords", () => {
  it.each([
    [{ days: weekday, times: [480] }, "Weekdays at 08:00"],
    [
      { days: [...weekday, "sat", "sun"] as const, times: [480, 725] },
      "Every day at 08:00 and 12:05",
    ],
    [{ days: ["sat", "sun"] as const, times: [600] }, "Weekends at 10:00"],
    [{ days: ["fri"] as const, times: [1020] }, "Fridays at 17:00"],
    [{ days: ["mon", "wed", "fri"] as const, times: [0] }, "Mon, Wed and Fri at 00:00"],
    [{ days: weekday, times: hourly }, "Weekdays, every hour from 09:00 to 17:00"],
    [{ days: weekday, times: [480, 600, 720, 840] }, "Weekdays, every 2 hours from 08:00 to 14:00"],
    [
      { days: weekday, times: [480, 510, 540, 570] },
      "Weekdays, every 30 minutes from 08:00 to 09:30",
    ],
    [{ days: weekday, times: [480, 500, 720, 840] }, "Weekdays, 4 times from 08:00 to 14:00"],
  ])("says when %o starts as people would", (shift, words) => {
    expect(shiftWords(shift)).toBe(words);
  });
});

describe("startWords", () => {
  it("says which day it is from where its person is", () => {
    const now = Date.parse("2026-12-23T23:30:00Z");
    const says = (iso: string, timeZone = "UTC") => startWords(Date.parse(iso), timeZone, now);

    expect(says("2026-12-23T23:45:00Z")).toBe("today at 23:45");
    expect(says("2026-12-24T08:00:00Z")).toBe("tomorrow at 08:00");
    // Already Christmas Eve in Paris.
    expect(says("2026-12-24T08:00:00Z", "Europe/Paris")).toBe("today at 09:00");
    expect(says("2026-12-28T08:00:00Z")).toBe("on Monday at 08:00");
    expect(says("2026-12-30T08:00:00Z")).toBe("next Wednesday at 08:00");
  });
});
