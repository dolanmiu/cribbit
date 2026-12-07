import { describe, expect, it } from "vitest";

import { runnerSettings } from "@cribbit/models";

import { clockStopsAt, minuteAt } from "./clock";

const setAtMs = 1_000_000;
const keptAtMs = setAtMs;

describe("minuteAt", () => {
  it("runs the shared clock on from when it was set, at its speed", () => {
    expect(minuteAt({ minute: 600, speed: "play", setAtMs, keptAtMs }, setAtMs + 2_500)).toBe(602);
    expect(minuteAt({ minute: 600, speed: "fast", setAtMs, keptAtMs }, setAtMs + 2_500)).toBe(610);
  });

  it("holds a paused clock, and never runs one backwards", () => {
    expect(minuteAt({ minute: 600, speed: "pause", setAtMs, keptAtMs }, setAtMs + 60_000)).toBe(
      600,
    );
    expect(minuteAt({ minute: 600, speed: "play", setAtMs, keptAtMs }, setAtMs - 5_000)).toBe(600);
  });

  it("stops the clock a while after anyone last kept it, however long nobody comes back", () => {
    const lapse = runnerSettings.clockLapseSeconds * 1000;
    const clock = { minute: 600, speed: "play", setAtMs, keptAtMs: setAtMs + 60_000 } as const;
    const stoppedAt = 600 + (60_000 + lapse) / 1000;

    expect(clockStopsAt(clock)).toBe(setAtMs + 60_000 + lapse);
    expect(minuteAt(clock, setAtMs + 60_000)).toBe(660);
    expect(minuteAt(clock, setAtMs + 86_400_000)).toBe(stoppedAt);
  });
});
