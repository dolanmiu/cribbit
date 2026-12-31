import { describe, expect, it } from "vitest";

import type { QueuedTask } from "@punktown/crib";
import type { StoredKeepsake } from "@punktown/crib/firestore";
import { olderTaskDefaults } from "@punktown/models";

import { bedSize, gardenFlowers, mostFlowers } from "./garden";

const day = 24 * 60 * 60_000;
const now = 30 * day;

const done = (
  id: string,
  finishedDaysAgo: number,
  state: QueuedTask["state"] = "done",
): QueuedTask => {
  return {
    id,
    critterId: "pip",
    title: `Task ${id}`,
    state,
    order: 1,
    updatedAtMs: now - finishedDaysAgo * day,
    ...olderTaskDefaults,
  };
};

const roadmap: StoredKeepsake = {
  id: "k1",
  taskId: "a",
  critterId: "pip",
  title: "Q3 roadmap",
  place: "web",
  where: "https://www.notion.so/q3",
  leftAtMs: now - day,
};

describe("gardenFlowers", () => {
  it("blooms a flower for each task done this week, with what its agent left", () => {
    const flowers = gardenFlowers(
      [done("a", 1), done("b", 6.5), done("c", 8), done("d", 1, "failed"), done("e", 0, "active")],
      [roadmap],
      now,
    );

    expect(flowers.map(({ taskId }) => taskId).sort()).toEqual(["a", "b"]);
    expect(flowers.find(({ taskId }) => taskId === "a")?.keepsakes).toEqual([roadmap]);
    expect(flowers.find(({ taskId }) => taskId === "b")?.keepsakes).toEqual([]);
  });

  it("sows every flower in its own patch of the bed", () => {
    const flowers = gardenFlowers(
      Array.from({ length: 12 }, (_, index) => done(`t${index}`, index * 0.1)),
      [],
      now,
    );
    const spots = new Set(flowers.map(({ at }) => `${at.x.toFixed(2)} ${at.z.toFixed(2)}`));

    expect(spots.size).toBe(12);
    for (const { at } of flowers) {
      expect(Math.abs(at.x)).toBeLessThan(bedSize.width / 2);
      expect(Math.abs(at.z)).toBeLessThan(bedSize.depth / 2);
    }
  });

  it("keeps a flower where it is as new ones come up", () => {
    const first = gardenFlowers([done("a", 2)], [], now)[0];
    const later = gardenFlowers(
      [
        done("a", 2),
        ...Array.from({ length: mostFlowers - 1 }, (_, index) => done(`n${index}`, 1)),
      ],
      [],
      now,
    ).find(({ taskId }) => taskId === "a");

    expect(later?.at).toEqual(first.at);
    expect(later?.petals).toBe(first.petals);
  });

  it("keeps the newest when there are more than the bed holds", () => {
    const flowers = gardenFlowers(
      Array.from({ length: mostFlowers + 5 }, (_, index) => done(`t${index}`, index * 0.01)),
      [],
      now,
    );

    expect(flowers).toHaveLength(mostFlowers);
    expect(flowers.some(({ taskId }) => taskId === `t${mostFlowers + 4}`)).toBe(false);
    expect(flowers.some(({ taskId }) => taskId === "t0")).toBe(true);
  });
});
