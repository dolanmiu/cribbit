import { afterEach, describe, expect, it, vi } from "vitest";

import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";
import { createKeepsakeStore, type NewKeepsake } from "./keepsakeStore";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

const roadmap: NewKeepsake = {
  id: "k1",
  taskId: "t1",
  critterId: "pip",
  title: "Q3 roadmap in Notion",
  place: "web",
  where: "https://www.notion.so/q3-roadmap",
};

const task = (id: string, critterId: string, state: string, title = `Task ${id}`): void => {
  firestore.docs.set(`cribs/crib-1/tasks/${id}`, { critterId, title, state, order: 1 });
};

describe("createKeepsakeStore", () => {
  it("leaves a keepsake as whoever runs the agent, stamped by the server", async () => {
    const store = createKeepsakeStore(db);

    await store.leave("crib-1", "uid-1", roadmap);

    expect(firestore.docs.get("cribs/crib-1/keepsakes/k1")).toMatchObject({
      title: "Q3 roadmap in Notion",
      leftBy: "uid-1",
    });
    expect(await store.read("crib-1")).toEqual([{ ...roadmap, leftAtMs: firestore.stampedAt }]);
  });

  it("follows the keepsakes as they're left", async () => {
    const store = createKeepsakeStore(db);
    const seen: number[] = [];
    const stop = store.watch(
      "crib-1",
      (keepsakes) => seen.push(keepsakes.length),
      () => {},
    );

    await store.leave("crib-1", "uid-1", roadmap);
    stop();
    await store.leave("crib-1", "uid-1", { ...roadmap, id: "k2" });

    expect(seen).toEqual([0, 1]);
  });

  it("finds the task a critter's agent has in hand", async () => {
    const store = createKeepsakeStore(db);

    task("t0", "pip", "done");
    task("t2", "clover", "active");

    expect(await store.taskInHand("crib-1", "pip")).toBeNull();

    task("t1", "pip", "active", "Write the Q3 roadmap");

    expect(await store.taskInHand("crib-1", "pip")).toEqual({
      id: "t1",
      title: "Write the Q3 roadmap",
    });
  });
});
