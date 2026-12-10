import { afterEach, describe, expect, it, vi } from "vitest";

import { homeCrib, listCribs, listMemberships } from "./cribListing";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const at = (ms: number) => ({ toMillis: () => ms });

/** Puts `uid` in a crib owned by `owner`, joined at `joinedMs`. */
const seedMembership = (cribId: string, uid: string, owner: string, joinedMs: number) => {
  firestore.docs.set(`cribs/${cribId}/members/${uid}`, {
    uid,
    role: uid === owner ? "owner" : "player",
    displayName: uid === "pip" ? "Pip" : "Clover",
    joinedAt: at(joinedMs),
  });
};

describe("listMemberships", () => {
  it("lists every crib someone is in, the one joined first first", async () => {
    seedMembership("clovers", "pip", "clover", 2_000);
    seedMembership("pips", "pip", "pip", 1_000);
    seedMembership("clovers", "clover", "clover", 500);

    expect(await listMemberships(db, "pip")).toEqual([
      { cribId: "pips", role: "owner", joinedAtMs: 1_000 },
      { cribId: "clovers", role: "player", joinedAtMs: 2_000 },
    ]);
    expect(await listMemberships(db, "stranger")).toEqual([]);
  });
});

describe("listCribs", () => {
  it("names each crib and its owner, leaving out any that has gone", async () => {
    seedMembership("clovers", "clover", "clover", 500);
    seedMembership("clovers", "pip", "clover", 2_000);
    seedMembership("pips", "pip", "pip", 1_000);
    seedMembership("gone", "pip", "clover", 3_000);
    firestore.docs.set("cribs/clovers", { name: "Thistle Hollow", ownerUid: "clover" });
    firestore.docs.set("cribs/pips", { name: "Mossbell Meadow", ownerUid: "pip" });

    expect(await listCribs(db, "pip")).toEqual([
      {
        cribId: "pips",
        role: "owner",
        joinedAtMs: 1_000,
        name: "Mossbell Meadow",
        ownerName: "Pip",
      },
      {
        cribId: "clovers",
        role: "player",
        joinedAtMs: 2_000,
        name: "Thistle Hollow",
        ownerName: "Clover",
      },
    ]);
  });
});

describe("homeCrib", () => {
  it("opens the crib someone owns, or else the one they joined first", () => {
    expect(
      homeCrib([
        { cribId: "first", role: "player", joinedAtMs: 1 },
        { cribId: "own", role: "owner", joinedAtMs: 2 },
      ]),
    ).toBe("own");
    expect(
      homeCrib([
        { cribId: "first", role: "player", joinedAtMs: 1 },
        { cribId: "second", role: "player", joinedAtMs: 2 },
      ]),
    ).toBe("first");
    expect(homeCrib([])).toBeNull();
  });
});
