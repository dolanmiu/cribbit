import { describe, expect, it } from "vitest";

import type { QueuedTask } from "@cribbit/crib";
import { taskReviewDefaults } from "@cribbit/models";

import { outTray, standAt, taskBoard } from "../places/workYard";
import { stopsAfter, stopTarget } from "./trips";

const task = (id: string, state: QueuedTask["state"], critterId: string | null = "pip") => {
  return { id, critterId, title: id, state, order: 0, updatedAtMs: 0, ...taskReviewDefaults };
};

describe("stopsAfter", () => {
  it("sends a critter to the tray when its task ends, saying how it went", () => {
    expect(stopsAfter([task("a", "active")], [task("a", "done")]).get("pip")).toEqual([
      { kind: "tray", ok: true },
    ]);
    expect(stopsAfter([task("a", "blocked")], [task("a", "failed")]).get("pip")).toEqual([
      { kind: "tray", ok: false },
    ]);
  });

  it("sends a critter to the board for a task it starts, after handing in the last", () => {
    const stops = stopsAfter(
      [task("a", "active"), task("b", "queued")],
      [task("a", "done"), task("b", "active")],
    );

    expect(stops.get("pip")).toEqual([{ kind: "tray", ok: true }, { kind: "board" }]);
  });

  it("sends nobody anywhere when a task only waits, asks, or is taken back", () => {
    expect(stopsAfter([task("a", "queued")], [task("a", "queued")]).size).toBe(0);
    expect(stopsAfter([task("a", "active")], [task("a", "blocked")]).size).toBe(0);
    expect(stopsAfter([task("a", "blocked")], [task("a", "active")]).size).toBe(0);
    expect(stopsAfter([task("a", "queued")], []).size).toBe(0);
    expect(stopsAfter([task("a", "queued")], [task("a", "failed")]).size).toBe(0);
  });

  it("leaves out tasks nobody has taken", () => {
    expect(stopsAfter([], [task("a", "active", null)]).size).toBe(0);
  });
});

describe("stopTarget", () => {
  it("stands a critter at the board or the tray, beside anyone else there", () => {
    expect(stopTarget({ kind: "board" }, 0).spot).toEqual(standAt(taskBoard, 0));
    expect(stopTarget({ kind: "tray", ok: true }, 1).spot).toEqual(standAt(outTray, 1));
    expect(stopTarget({ kind: "board" }, 0).spot).not.toEqual(
      stopTarget({ kind: "board" }, 1).spot,
    );
  });

  it("cheers good work in and slumps over bad", () => {
    expect(stopTarget({ kind: "tray", ok: true }, 0).pose).toBe("cheer");
    expect(stopTarget({ kind: "tray", ok: false }, 0).pose).toBe("slump");
  });
});
