import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createCribHost } from "./cribHost";

const retryAfterMs = 30_000;

/** A stand-in for running cribs, recording which are running and failing them on demand. */
const fakeRuns = () => {
  const running = new Set<string>();
  const onErrors = new Map<string, (error: unknown) => void>();
  const run = vi.fn((cribId: string, onError: (error: unknown) => void) => {
    running.add(cribId);
    onErrors.set(cribId, onError);

    return async () => {
      running.delete(cribId);
    };
  });

  return { running, run, fail: (cribId: string) => onErrors.get(cribId)?.(new Error("gone")) };
};

const hostWith = (runs: ReturnType<typeof fakeRuns>) =>
  createCribHost({ run: runs.run, retryAfterMs, log: () => {} });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("createCribHost", () => {
  it("runs every hosted crib, once each, and stops one that is no longer hosted", async () => {
    const runs = fakeRuns();
    const host = hostWith(runs);

    host.host(["crib-1", "crib-2"]);
    host.host(["crib-1", "crib-2"]);
    expect([...runs.running]).toEqual(["crib-1", "crib-2"]);
    expect(runs.run).toHaveBeenCalledTimes(2);

    host.host(["crib-2"]);
    await vi.runAllTimersAsync();
    expect([...runs.running]).toEqual(["crib-2"]);
  });

  it("runs a crib again after it fails, while it's still hosted", async () => {
    const runs = fakeRuns();
    const host = hostWith(runs);

    host.host(["crib-1"]);
    runs.fail("crib-1");
    runs.fail("crib-1");
    await vi.advanceTimersByTimeAsync(0);
    expect(runs.running.size).toBe(0);

    host.host(["crib-1"]);
    expect(runs.running.size).toBe(0);

    await vi.advanceTimersByTimeAsync(retryAfterMs);
    expect([...runs.running]).toEqual(["crib-1"]);
    expect(runs.run).toHaveBeenCalledTimes(2);
  });

  it("gives up on a failed crib once it is no longer hosted", async () => {
    const runs = fakeRuns();
    const lines: string[] = [];
    const host = createCribHost({ run: runs.run, retryAfterMs, log: (line) => lines.push(line) });

    host.host(["crib-1"]);
    runs.fail("crib-1");
    host.host([]);
    await vi.advanceTimersByTimeAsync(retryAfterMs);

    expect(runs.running.size).toBe(0);
    expect(runs.run).toHaveBeenCalledTimes(1);
    expect(lines.at(-1)).toBe("Crib crib-1 is no longer hosted");
  });

  it("stops a crib that fails the moment it starts", async () => {
    const left: string[] = [];
    const host = createCribHost({
      run: (cribId, onError) => {
        onError(new Error("This crib no longer exists."));

        return async () => {
          left.push(cribId);
        };
      },
      retryAfterMs,
      log: () => {},
    });

    host.host(["crib-gone"]);
    await vi.advanceTimersByTimeAsync(0);

    expect(left).toEqual(["crib-gone"]);
  });

  it("says why a crib stopped, and when one couldn't be left", async () => {
    const lines: string[] = [];
    const host = createCribHost({
      run: (_cribId, onError) => {
        onError("refused");

        return () => Promise.reject(new Error("offline"));
      },
      retryAfterMs,
      log: (line) => lines.push(line),
    });

    host.host(["crib-1"]);
    await vi.advanceTimersByTimeAsync(0);

    expect(lines).toEqual([
      "Running crib crib-1",
      "Crib crib-1 stopped running: refused",
      "Couldn't leave a crib: offline",
    ]);
  });

  it("leaves every crib when stopped, and runs none again", async () => {
    const runs = fakeRuns();
    const host = hostWith(runs);

    host.host(["crib-1", "crib-2"]);
    runs.fail("crib-2");
    await host.stop();
    host.host(["crib-1", "crib-2", "crib-3"]);
    await vi.advanceTimersByTimeAsync(retryAfterMs);

    expect(runs.running.size).toBe(0);
    expect(runs.run).toHaveBeenCalledTimes(2);
  });
});
