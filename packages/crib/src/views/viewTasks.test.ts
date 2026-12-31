import { describe, expect, it } from "vitest";

import { limits } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";
import {
  mendViewTitle,
  rebuildViewTitle,
  roomToAsk,
  showViewTitle,
  viewTaskInHand,
} from "./viewTasks";

const calendar = { id: crypto.randomUUID(), kind: "calendar" } as const;

describe("a view's tasks", () => {
  it("name the piece and the tool, with room left to say what to show", () => {
    expect(showViewTitle("Trello", { ...calendar, id: "c1" }, " This week,\n mine only ")).toBe(
      "Show Trello on the calendar with show_view (piece c1): This week, mine only",
    );

    const room = roomToAsk("Google Calendar", calendar);
    const asked = "x".repeat(room);

    expect(room).toBeGreaterThan(80);
    expect(showViewTitle("Google Calendar", calendar, asked)).toHaveLength(limits.title);
    expect(rebuildViewTitle(calendar, asked)).toContain(asked);
  });

  it("are found again while they're still to do", () => {
    const task = { id: "t1", state: "queued", title: "Tidy the desk" } as QueuedTask;
    const mending: QueuedTask = { ...task, id: "t2", title: mendViewTitle(calendar) };

    expect(viewTaskInHand([task, mending], calendar.id)).toBe(mending);
    expect(viewTaskInHand([{ ...mending, state: "done" }], calendar.id)).toBeUndefined();
    expect(viewTaskInHand([mending], "another")).toBeUndefined();
  });
});
