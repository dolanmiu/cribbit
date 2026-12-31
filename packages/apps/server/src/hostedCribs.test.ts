import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "@punktown/crib/testing/fakeFirestore";
import { seedCrib } from "@punktown/crib/testing/seedCrib";
import { cribPath } from "@punktown/models";

import { watchHostedCribs } from "./hostedCribs";

vi.mock(
  "firebase/firestore",
  async () => (await import("@punktown/crib/testing/fakeFirestore")).firestore.module,
);

afterEach(resetFirestore);

describe("watchHostedCribs", () => {
  it("names the hosted towns, and follows an owner choosing or leaving hosting", async () => {
    seedCrib("crib-1");
    seedCrib("crib-2");
    await firestore.module.updateDoc({ path: cribPath("crib-2") }, { hosting: "hosted" });
    const seen: (readonly string[])[] = [];
    const stop = watchHostedCribs(
      db,
      (cribIds) => seen.push(cribIds),
      () => {},
    );

    await firestore.module.updateDoc({ path: cribPath("crib-1") }, { hosting: "hosted" });
    await firestore.module.updateDoc({ path: cribPath("crib-2") }, { hosting: "local" });
    stop();

    expect(seen).toEqual([["crib-2"], ["crib-1", "crib-2"], ["crib-1"]]);
  });
});
