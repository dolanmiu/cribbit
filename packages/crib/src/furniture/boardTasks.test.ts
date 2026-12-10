import { describe, expect, it } from "vitest";

import type { StandingPiece } from "../firestore/furnitureStore";
import type { QueuedTask } from "../runningCrib";
import type { BoardLayout } from "./board";
import { boardKey, boardsDue, copyAgainTitle, keepElsewhereTitle } from "./boardTasks";

const hour = 60 * 60_000;

const piece = (id: string, kind: StandingPiece["kind"] = "kanban-board"): StandingPiece => ({
  id,
  kind,
  at: { x: 0, z: 0 },
  rotation: 0,
});

const keptBy = (critterId: string, everyMinutes = 60): BoardLayout => ({
  furnitureId: "kanban",
  columns: ["To do"],
  lanes: [],
  keptIn: { where: "https://www.notion.so/Roadmap", wiring: "Notion", everyMinutes, critterId },
  setAtMs: 0,
});

const due = (
  layouts: BoardLayout[],
  { nowMs = 2 * hour, tasks = [] as QueuedTask[], lastAsked = new Map<string, number>() } = {},
) =>
  boardsDue({
    furniture: [piece("kanban")],
    boards: { layouts, cards: [] },
    tasks,
    critterId: "pip",
    nowMs,
    lastAsked,
  });

describe("boardsDue", () => {
  it("asks the critter that copies a board to copy it again once its time has come", () => {
    expect(due([keptBy("pip")])).toEqual([
      { key: boardKey("kanban"), title: copyAgainTitle("kanban") },
    ]);
    expect(due([keptBy("pip")], { nowMs: hour / 2 })).toEqual([]);
  });

  it("leaves boards kept here, copied only on asking, or copied by another critter", () => {
    expect(due([{ ...keptBy("pip"), keptIn: null }])).toEqual([]);
    expect(due([keptBy("pip", 0)])).toEqual([]);
    expect(due([keptBy("bramble")])).toEqual([]);
  });

  it("waits a whole while after last asking, and never asks twice while a copy is still to do", () => {
    expect(
      due([keptBy("pip")], { lastAsked: new Map([[boardKey("kanban"), 1.5 * hour]]) }),
    ).toEqual([]);
    expect(
      due([keptBy("pip")], {
        tasks: [
          {
            id: "t1",
            critterId: "pip",
            title: copyAgainTitle("kanban"),
            state: "queued",
            order: 1,
          } as QueuedTask,
        ],
      }),
    ).toEqual([]);
  });

  it("names the piece and where it's kept in the task that asks for a copy", () => {
    expect(keepElsewhereTitle("kanban", "https://www.notion.so/Roadmap")).toBe(
      "Keep the kanban board (piece kanban) in https://www.notion.so/Roadmap, copying it here with the cribbit tools",
    );
  });
});
