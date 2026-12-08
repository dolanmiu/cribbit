import { describe, expect, it, vi } from "vitest";

import type { RunnerWrites } from "../firestore/runnerWrites";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import { createDutyPerformer } from "./dutyPerformer";
import type { RunnerIdentity } from "./runnerDuties";

const runner: RunnerIdentity = {
  id: "runner-1",
  uid: "pip-uid",
  displayName: "Pip",
  kind: "browser",
  home: null,
  capacity: 8,
};

/** Writes the test settles by hand, so a duty can be caught while it is under way. */
const heldWrites = () => {
  const pending: { resolve: () => void; reject: (error: unknown) => void }[] = [];
  const perform = vi.fn<RunnerWrites["perform"]>(
    () => new Promise<void>((resolve, reject) => pending.push({ resolve, reject })),
  );

  return { perform, pending };
};

describe("createDutyPerformer", () => {
  it("starts each duty once while it is under way, and again once it settles", async () => {
    const writes = heldWrites();
    const perform = createDutyPerformer(writes, "crib-1", runner);
    const now = Date.now();
    const alone = { ...sampleCrib(), runners: [sampleRunner({ heartbeatAtMs: now })] };

    perform(alone, now);
    perform(alone, now);

    expect(writes.perform.mock.calls.map(([, , duty]) => duty)).toEqual([
      { type: "claim", critterId: "pip" },
      { type: "claim", critterId: "clover" },
      { type: "claim", critterId: "bramble" },
    ]);

    writes.pending[0].resolve();
    writes.pending[1].reject(new Error("permission-denied"));
    await new Promise((settle) => setTimeout(settle));
    perform(alone, now);

    expect(writes.perform).toHaveBeenCalledTimes(5);
  });

  it("joins a crib it is not in yet, writing on behalf of its runner", () => {
    const writes = heldWrites();

    createDutyPerformer(writes, "crib-1", runner)(sampleCrib(), Date.now());

    expect(writes.perform).toHaveBeenCalledWith("crib-1", runner, { type: "join" });
  });
});
