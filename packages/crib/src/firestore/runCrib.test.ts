import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runnerSettings } from "@punktown/models";

import type { RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib } from "../runningCrib";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { runCrib } from "./runCrib";
import { createRunnerWrites } from "./runnerWrites";
import { seedCrib } from "./seedCrib.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

const runner: RunnerIdentity = {
  id: "server-1",
  uid: "punktown-server",
  displayName: "PunkTown",
  kind: "server",
  home: null,
  capacity: runnerSettings.serverCapacity,
};

beforeEach(() => {
  vi.useFakeTimers({ now: firestore.stampedAt });
});

afterEach(() => {
  vi.useRealTimers();
  resetFirestore();
});

describe("runCrib", () => {
  it("joins the town, takes on the critters it may run, and hears each change", async () => {
    seedCrib();
    const seen: RunningCrib[] = [];
    const stop = runCrib(db, createRunnerWrites(db), "crib-1", runner, {
      onCrib: (crib) => seen.push(crib),
      onError: () => {},
    });

    await vi.advanceTimersByTimeAsync(runnerSettings.dutyTickSeconds * 1000);

    expect(firestore.docs.get("cribs/crib-1/runners/server-1")).toMatchObject({ kind: "server" });
    expect(seen.at(-1)?.critters.map((critter) => critter.runner)).toContain("server-1");

    await stop();
  });

  it("looks over its duties as time passes, with no change to hear", async () => {
    seedCrib();
    const stop = runCrib(db, createRunnerWrites(db), "crib-1", runner, { onError: () => {} });

    await vi.advanceTimersByTimeAsync(runnerSettings.dutyTickSeconds * 1000);
    let writes = 0;
    firestore.commits.before = () => {
      writes += 1;
    };

    try {
      // Nothing in the crib changes, yet its heartbeat comes due.
      await vi.advanceTimersByTimeAsync(runnerSettings.heartbeatSeconds * 1000);

      expect(writes).toBeGreaterThan(0);
    } finally {
      await stop();
    }
  });

  it("leaves the town when stopped, freeing its critters at once", async () => {
    seedCrib();
    const stop = runCrib(db, createRunnerWrites(db), "crib-1", runner, { onError: () => {} });

    await vi.advanceTimersByTimeAsync(runnerSettings.dutyTickSeconds * 1000);
    await stop();

    expect(firestore.docs.has("cribs/crib-1/runners/server-1")).toBe(false);
  });

  it("stops quietly when the town refuses to let it leave", async () => {
    seedCrib();
    const stop = runCrib(db, createRunnerWrites(db), "crib-1", runner, { onError: () => {} });

    firestore.commits.before = () => {
      throw new Error("Missing or insufficient permissions.");
    };

    await expect(stop()).resolves.toBeUndefined();
  });

  it("says when the town can no longer be watched", () => {
    const errors: unknown[] = [];
    const stop = runCrib(db, createRunnerWrites(db), "crib-gone", runner, {
      onError: (error) => errors.push(error),
    });

    expect(errors).toHaveLength(1);

    void stop();
  });
});
