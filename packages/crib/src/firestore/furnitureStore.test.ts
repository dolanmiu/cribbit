import { afterEach, describe, expect, it, vi } from "vitest";

import { acornSettings } from "@punktown/models";

import { createBoardStore } from "./boardStore";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createFurnishingsStore, type NewHook } from "./furnitureStore";
import { createSheetStore } from "./sheetStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const today: NewHook = {
  furnitureId: "cal",
  hook: "today",
  value: "Stand-up at 10",
  wiring: "Google Calendar: today's events",
  everyMinutes: 60,
  critterId: "pip",
};

const place = (id: string, kind: string): void => {
  firestore.docs.set(`cribs/crib-1/furniture/${id}`, {
    kind,
    at: { x: 1, z: 4 },
    rotation: 0,
    placedBy: "uid-1",
    placedAt: { seconds: 1 },
  });
};

describe("createFurnishingsStore", () => {
  it("reads what stands in the crib and what its hooks show, leaving out kinds it doesn't know", async () => {
    const store = createFurnishingsStore(db);

    place("cal", "calendar");
    place("ufo", "spaceship");
    await store.setHook("crib-1", "uid-1", today);

    const { furniture, hooks } = await store.read("crib-1");

    expect(furniture).toEqual([{ id: "cal", kind: "calendar", at: { x: 1, z: 4 }, rotation: 0 }]);
    expect(hooks).toEqual([{ ...today, setAtMs: 5000 }]);
    expect(firestore.docs.get("cribs/crib-1/hooks/cal_today")).toMatchObject({ setBy: "uid-1" });
  });

  it("follows the furniture and its hooks as they change", async () => {
    const store = createFurnishingsStore(db);
    const seen: { pieces: number; hooks: number }[] = [];
    const stop = store.watch(
      "crib-1",
      ({ furniture, hooks }) => seen.push({ pieces: furniture.length, hooks: hooks.length }),
      () => {},
    );

    place("cal", "calendar");
    await store.setHook("crib-1", "uid-1", today);
    stop();
    place("box", "letterbox");

    expect(seen.at(0)).toEqual({ pieces: 0, hooks: 0 });
    expect(seen.at(-1)).toEqual({ pieces: 1, hooks: 1 });
  });

  it("writes a hook again over what it showed", async () => {
    const store = createFurnishingsStore(db);

    await store.setHook("crib-1", "uid-1", today);
    await store.setHook("crib-1", "uid-2", { ...today, value: "Nothing on" });

    expect((await store.read("crib-1")).hooks.map(({ value }) => value)).toEqual(["Nothing on"]);
  });

  it("takes a piece away with whatever its hooks showed", async () => {
    const store = createFurnishingsStore(db);

    place("cal", "calendar");
    place("box", "letterbox");
    await store.setHook("crib-1", "uid-1", today);
    await store.setHook("crib-1", "uid-1", { ...today, furnitureId: "box", hook: "unread" });
    await store.removePiece("crib-1", "cal", "uid-1");

    const { furniture, hooks } = await store.read("crib-1");

    expect(furniture.map(({ id }) => id)).toEqual(["box"]);
    expect(hooks.map(({ furnitureId }) => furnitureId)).toEqual(["box"]);
  });

  it("takes a tank away with how it was kept", async () => {
    const store = createFurnishingsStore(db);

    place("tank", "aquarium");
    firestore.docs.set("cribs/crib-1/tanks/tank", { tendedAt: 1, cleanedAt: 1, keptBy: "uid-1" });
    await store.removePiece("crib-1", "tank", "uid-1");

    expect(firestore.docs.has("cribs/crib-1/tanks/tank")).toBe(false);
  });

  it("gives a piece's price back as it's put away, starting a purse a crib has yet to keep", async () => {
    const store = createFurnishingsStore(db);
    const purse = "cribs/crib-1/purses/main";

    place("chair", "armchair");
    place("plant", "potted-plant");
    place("ship", "spaceship");
    await store.removePiece("crib-1", "chair", "uid-2");

    expect(firestore.docs.get(purse)).toMatchObject({
      acorns: acornSettings.starting + 30,
      change: { kind: "sold", id: "chair" },
      changedBy: "uid-2",
    });

    await store.removePiece("crib-1", "plant", "uid-2");
    await store.removePiece("crib-1", "ship", "uid-2");
    await store.removePiece("crib-1", "gone", "uid-2");

    expect(firestore.docs.get(purse)).toMatchObject({
      acorns: acornSettings.starting + 40,
      change: { kind: "sold", id: "plant" },
    });
    expect((await store.read("crib-1")).furniture).toEqual([]);
  });

  it("takes a board away with its layout and its cards, leaving other boards'", async () => {
    const store = createFurnishingsStore(db);
    const boards = createBoardStore(db);
    const card = {
      title: "Ship it",
      note: "",
      column: "To do",
      lane: null,
      critterId: null,
      order: 0,
    };

    place("kanban", "kanban-board");
    place("other", "kanban-board");
    await boards.lay("crib-1", "uid-1", {
      furnitureId: "kanban",
      columns: ["Now"],
      lanes: [],
      keptIn: null,
    });
    await boards.write("crib-1", "uid-1", { ...card, id: "c1", furnitureId: "kanban" });
    await boards.write("crib-1", "uid-1", { ...card, id: "c2", furnitureId: "other" });
    await store.removePiece("crib-1", "kanban", "uid-1");

    const left = await boards.read("crib-1");

    expect(left.layouts).toEqual([]);
    expect(left.cards.map(({ id }) => id)).toEqual(["c2"]);
  });

  it("takes a filing cabinet away with its notes, leaving other pieces'", async () => {
    const store = createFurnishingsStore(db);
    const sheets = createSheetStore(db);
    const note = { title: "Releasing", text: "Tag it", keptIn: null, critterId: "pip" };

    place("cabinet", "filing-cabinet");
    place("other", "filing-cabinet");
    await sheets.write("crib-1", "uid-1", { ...note, id: "s1", furnitureId: "cabinet" });
    await sheets.write("crib-1", "uid-1", { ...note, id: "s2", furnitureId: "other" });
    await store.removePiece("crib-1", "cabinet", "uid-1");

    expect((await sheets.read("crib-1")).map(({ id }) => id)).toEqual(["s2"]);
  });
});
