import { afterEach, describe, expect, it, vi } from "vitest";

import { viewSettings } from "@punktown/models";

import type { StoredView, StoredViewAsk, StoredViewReading } from "../views/storedView";
import { exampleView } from "../views/viewGuide";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createFurnishingsStore } from "./furnitureStore";
import { createViewStore } from "./viewStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(() => {
  resetFirestore();
  vi.useRealTimers();
});

const view = {
  furnitureId: "calendar-1",
  recipe: JSON.stringify(exampleView),
  asked: "This week",
  critterId: "pip",
};

const pathsLeft = () => [...firestore.docs.keys()];

describe("createViewStore", () => {
  it("shows a view with its first reading, for everyone following", async () => {
    const store = createViewStore(db);
    const views: (readonly StoredView[])[] = [];
    const readings: (StoredViewReading | null)[] = [];

    store.watch("crib-1", (now) => views.push(now), vi.fn());
    store.watchReading("crib-1", "calendar-1", (now) => readings.push(now), vi.fn());
    expect(readings).toEqual([null]);

    await store.show("crib-1", "uid-1", view, "[]");

    expect(views.at(-1)).toEqual([expect.objectContaining({ ...view, builtBy: "uid-1" })]);
    expect(readings.at(-1)).toMatchObject({ blocks: "[]", trouble: null, mendAskedAtMs: null });
    await expect(store.readReading("crib-1", "calendar-1")).resolves.toEqual(readings.at(-1));
  });

  it("goes on showing the last good reading through trouble, until it reads again", async () => {
    const store = createViewStore(db);

    await store.show("crib-1", "uid-1", view, "[1]");
    await store.fail("crib-1", "uid-1", view, {
      trouble: "changed",
      problem: "starts is missing",
      mendAsked: true,
    });
    await expect(store.readReading("crib-1", "calendar-1")).resolves.toMatchObject({
      blocks: "[1]",
      trouble: "changed",
      problem: "starts is missing",
      mendAskedAtMs: expect.any(Number),
    });

    await store.keep("crib-1", "uid-1", view, "[2]");
    await expect(store.readReading("crib-1", "calendar-1")).resolves.toMatchObject({
      blocks: "[2]",
      trouble: null,
      problem: null,
      mendAskedAtMs: null,
    });
  });

  it("takes a view down with what it showed at a glance, as putting its piece away does", async () => {
    const store = createViewStore(db);

    firestore.docs.set("cribs/crib-1/hooks/calendar-1_today", { hook: "today" });
    await store.show("crib-1", "uid-1", view, "[]");
    await store.remove("crib-1", view);
    expect(pathsLeft()).toEqual([]);

    await store.show("crib-1", "uid-1", view, "[]");
    await createFurnishingsStore(db).removePiece("crib-1", "calendar-1", "uid-1");
    expect(pathsLeft()).toEqual([]);
  });

  it("asks the computer that reads a view for an older page, and clears up after", async () => {
    const store = createViewStore(db);
    const asks: (readonly StoredViewAsk[])[] = [];

    store.watchAsks("crib-1", "pip", (now) => asks.push(now), vi.fn());

    const page = store.ask("crib-1", "uid-2", view, "page-2");

    await vi.waitFor(() => expect(asks.at(-1)).toHaveLength(1));

    const [ask] = asks.at(-1) ?? [];

    expect(ask).toMatchObject({ furnitureId: "calendar-1", older: "page-2", over: false });
    await store.answer("crib-1", ask.id, { answer: "{}", problem: null });
    await expect(page).resolves.toBe("{}");
    await vi.waitFor(() => expect(pathsLeft()).toEqual([]));

    const again = store.ask("crib-1", "uid-2", view, null);
    const refused = expect(again).rejects.toThrow("Post is down.");

    await vi.waitFor(() => expect(asks.at(-1)).toHaveLength(1));
    await store.answer("crib-1", asks.at(-1)![0].id, { answer: null, problem: "Post is down." });
    await refused;
  });

  it("stops waiting for a computer that never answers", async () => {
    vi.useFakeTimers();

    const asked = createViewStore(db).ask("crib-1", "uid-2", view, null);
    const refused = expect(asked).rejects.toThrow("didn't answer");

    await vi.advanceTimersByTimeAsync(viewSettings.answerSeconds * 1000);
    await refused;
    expect(pathsLeft()).toEqual([]);
  });
});
