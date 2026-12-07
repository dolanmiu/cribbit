import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { findCrib } from "./findCrib";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("findCrib", () => {
  it("finds the crib someone is a member of, or none", async () => {
    firestore.docs.set("cribs/crib-1/members/pip-uid", { uid: "pip-uid" });

    expect(await findCrib(db, "pip-uid")).toBe("crib-1");
    expect(await findCrib(db, "stranger")).toBeNull();
  });
});
