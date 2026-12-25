import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredHire } from "../hires/hires";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createHireStore } from "./hireStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const offered = { offerId: "offer-1", manager: "pip", hired: "fern", job: "Look after the bills." };
const yes = { agrees: true, why: "Happy to." };
const no = { agrees: false, why: "I've enough on." };

const follow = () => {
  const store = createHireStore(db);
  const seen: (StoredHire | null)[] = [];

  store.watch("crib-1", "pip", "fern", (hire) => seen.push(hire), vi.fn());

  const last = (): StoredHire => {
    const hire = seen.at(-1) ?? null;

    if (hire === null) {
      throw new Error("There's no hire between them");
    }

    return hire;
  };

  return { store, seen, last };
};

describe("createHireStore", () => {
  it("offers a job as whoever suggests it, for each side to answer", async () => {
    const { store, seen, last } = follow();

    expect(seen).toEqual([null]);
    await store.offer("crib-1", "uid-1", offered);

    expect(firestore.docs.get("cribs/crib-1/hires/pip_fern")).toMatchObject({ offeredBy: "uid-1" });
    expect(last()).toMatchObject({ ...offered, managerAnswer: null, hiredAnswer: null });

    expect(await store.answer("crib-1", last(), "hired", yes)).toBe(true);
    expect(await store.answer("crib-1", last(), "manager", yes)).toBe(true);
    expect(last()).toMatchObject({ managerAnswer: yes, hiredAnswer: yes });
  });

  it("keeps an answer to the offer it was given, and to the first given", async () => {
    const { store, last } = follow();

    await store.offer("crib-1", "uid-1", offered);

    const first = last();

    await store.offer("crib-1", "uid-1", { ...offered, offerId: "offer-2", managerAnswer: yes });

    expect(await store.answer("crib-1", first, "hired", yes)).toBe(false);
    expect(await store.answer("crib-1", last(), "hired", no)).toBe(true);
    expect(await store.answer("crib-1", last(), "hired", yes)).toBe(false);
    expect(last()).toMatchObject({ offerId: "offer-2", managerAnswer: yes, hiredAnswer: no });
  });

  it("ends one, after which there's nothing left to answer", async () => {
    const { store, seen, last } = follow();

    await store.offer("crib-1", "uid-1", offered);

    const hire = last();

    await store.end("crib-1", "pip", "fern");

    expect(seen.at(-1)).toBeNull();
    expect(await store.answer("crib-1", hire, "hired", yes)).toBe(false);
  });
});
