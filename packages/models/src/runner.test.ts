import { describe, expect, it } from "vitest";

import { limits } from "./limits";
import { runnerSettings } from "./runner";

describe("runnerSettings", () => {
  const {
    heartbeatSeconds,
    staleAfterSeconds,
    clockLapseSeconds,
    keepClockSeconds,
    keepClockFallbackSeconds,
    forgetAfterSeconds,
    checkpointEveryMinutes,
    dutyTickSeconds,
    browserCapacity,
    terminalCapacity,
    serverCapacity,
  } = runnerSettings;

  it("counts a runner as gone only after several missed beats, and a hidden tab's slowed one", () => {
    expect(staleAfterSeconds).toBeGreaterThanOrEqual(heartbeatSeconds * 3);
    expect(staleAfterSeconds).toBeGreaterThan(60);
  });

  it("keeps the clock running for as long as anyone is there to keep it", () => {
    expect(keepClockSeconds).toBeLessThan(keepClockFallbackSeconds);
    expect(keepClockFallbackSeconds).toBeLessThan(clockLapseSeconds);
  });

  it("forgets a runner only long after it stopped counting", () => {
    expect(forgetAfterSeconds).toBeGreaterThan(staleAfterSeconds * 2);
  });

  it("looks over its duties more often than anything it has to do falls due", () => {
    expect(dutyTickSeconds).toBeLessThan(heartbeatSeconds);
    expect(dutyTickSeconds).toBeLessThan(keepClockSeconds);
  });

  it("asks for things the stored documents can hold", () => {
    expect(checkpointEveryMinutes).toBeGreaterThan(0);
    expect(browserCapacity).toBeGreaterThanOrEqual(1);
    expect(browserCapacity).toBeLessThanOrEqual(limits.capacity);
    expect(terminalCapacity).toBeGreaterThanOrEqual(1);
    expect(terminalCapacity).toBeLessThanOrEqual(limits.capacity);
    expect(serverCapacity).toBe(limits.capacity);
  });
});
