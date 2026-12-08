import { afterEach, describe, expect, it, vi } from "vitest";

import type { RunningCrib } from "../runningCrib";
import { owner, sampleMinute } from "../sampleCrib.test-utils";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { seedCrib } from "./seedCrib.test-utils";
import { watchRunningCrib } from "./watchRunningCrib";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const watch = (cribId: string) => {
  const seen: RunningCrib[] = [];
  const errors: unknown[] = [];
  const stop = watchRunningCrib(
    db,
    cribId,
    (crib) => seen.push(crib),
    (error) => errors.push(error),
  );

  return { seen, errors, stop };
};

describe("watchRunningCrib", () => {
  it("reports the whole crib once every part has arrived, then on every change", async () => {
    seedCrib();
    const { seen, stop } = watch("crib-1");

    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      cribId: "crib-1",
      ownerUid: owner.uid,
      hosting: "local",
      clock: {
        minute: sampleMinute,
        speed: "play",
        setAtMs: firestore.stampedAt,
        keptAtMs: firestore.stampedAt,
      },
      runners: [],
      tasks: [
        { id: "tidy", critterId: "pip", title: "Tidy the README", state: "active", order: 0 },
      ],
    });
    expect(seen[0].critters.map(({ name, runner }) => [name, runner])).toEqual([
      ["Bramble", null],
      ["Clover", null],
      ["Pip", null],
    ]);

    await firestore.module.setDoc({ path: "cribs/crib-1/leases/pip" }, { runner: "tab-1" });
    stop();
    await firestore.module.deleteDoc({ path: "cribs/crib-1/leases/pip" });

    expect(seen.at(-1)?.critters.find(({ id }) => id === "pip")?.runner).toBe("tab-1");
  });

  it("says when the crib it is watching is gone, and reports nothing", () => {
    const { seen, errors } = watch("missing");

    expect(seen).toEqual([]);
    expect(errors).toEqual([new Error("This crib no longer exists.")]);
  });
});
