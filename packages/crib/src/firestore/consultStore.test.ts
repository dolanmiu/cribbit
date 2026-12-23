import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredConsult } from "../consults/consults";
import { createConsultStore } from "./consultStore";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const asked = { askId: "ask-1", from: "pip", to: "bramble", question: "When is it due?" };

const follow = () => {
  const store = createConsultStore(db);
  const seen: (readonly StoredConsult[])[] = [];

  store.watch("crib-1", (consults) => seen.push(consults), vi.fn());

  return { store, last: () => seen.at(-1) };
};

describe("createConsultStore", () => {
  it("puts a question as whoever runs the critter asking, and brings back its answer", async () => {
    const { store, last } = follow();

    await store.ask("crib-1", "uid-1", asked);

    expect(firestore.docs.get("cribs/crib-1/consults/pip")).toMatchObject({ askedBy: "uid-1" });
    expect(last()).toEqual([
      expect.objectContaining({
        ...asked,
        answer: null,
        over: false,
        askedAtMs: expect.any(Number),
      }),
    ]);

    await store.answer("crib-1", "pip", "In March.");

    expect(last()).toEqual([
      expect.objectContaining({ ...asked, answer: "In March.", over: true }),
    ]);
  });

  it("writes a critter's next question over its last, so they never pile up", async () => {
    const { store, last } = follow();

    await store.ask("crib-1", "uid-1", asked);
    await store.giveUp("crib-1", "pip");
    expect(last()).toEqual([expect.objectContaining({ answer: null, over: true })]);

    await store.ask("crib-1", "uid-1", { ...asked, askId: "ask-2", to: "clover" });
    expect(last()).toEqual([
      expect.objectContaining({ askId: "ask-2", to: "clover", answer: null, over: false }),
    ]);
  });
});
