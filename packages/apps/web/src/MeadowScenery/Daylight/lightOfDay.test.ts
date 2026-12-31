import { describe, expect, it } from "vitest";

import { ownTimeZone } from "@punktown/crib";

import { daylightIn } from "./lightOfDay";

/** One afternoon in London, which is late at night in Tokyo. */
const londonAfternoon = Date.UTC(2026, 11, 10, 13, 0);
const minuteMs = 60_000;

describe("daylightIn", () => {
  it("lights the meadow by the owner's day, whatever the hour where the viewer is", () => {
    expect(daylightIn("Europe/London", londonAfternoon)).toEqual({
      sky: "#7fb3b4",
      surround: "#3f9196",
      ambient: "#d5e4f2",
      ambientIntensity: 1.05,
      sun: "#fff3da",
      sunIntensity: 1.8,
    });
    expect(daylightIn("Asia/Tokyo", londonAfternoon)).toMatchObject({
      surround: "#23506f",
      sunIntensity: 0.8,
    });
  });

  it("eases through dawn and dusk, a little each minute, rather than switching", () => {
    const londonDawn = Date.UTC(2026, 11, 10, 6, 15);
    const dawn = daylightIn("Europe/London", londonDawn);

    expect(dawn.sunIntensity).toBeGreaterThan(0.55);
    expect(dawn.sunIntensity).toBeLessThan(1.8);

    const day = Array.from({ length: 24 * 60 + 1 }, (_, minute) =>
      daylightIn("Europe/London", Date.UTC(2026, 11, 10, 0, minute)),
    );
    const steps = day
      .slice(1)
      .map((light, index) => Math.abs(light.sunIntensity - day[index].sunIntensity));

    expect(Math.max(...steps)).toBeLessThan(0.03);
  });

  it("follows this computer's own clock with no time zone to go on, or one it can't read", () => {
    const own = daylightIn(ownTimeZone(), londonAfternoon + 7 * 60 * minuteMs);

    expect(daylightIn(null, londonAfternoon + 7 * 60 * minuteMs)).toEqual(own);
    expect(daylightIn("Nowhere/Special", londonAfternoon + 7 * 60 * minuteMs)).toEqual(own);
  });
});
