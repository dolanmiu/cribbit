import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { QueuedTask } from "@punktown/crib";
import { olderTaskDefaults } from "@punktown/models";

import { findCritter } from "../../../critters/critter";
import { sampleCritters } from "../../../critters/sampleCritters";
import { taskList } from "./taskList";
import { TasksPanel } from "./TasksPanel";

const finished: QueuedTask = {
  ...olderTaskDefaults,
  id: "t1",
  critterId: "pip",
  title: "Fix the flaky test",
  state: "done",
  order: 0,
  updatedAtMs: 0,
  report: "Gave the clock test a fixed clock.",
};

/** Pip's tasks panel over `tasks`, with `onUndo` to hear what's asked. */
const showPanel = (tasks: readonly QueuedTask[], onUndo = vi.fn()) => {
  render(
    <TasksPanel
      critter={findCritter(sampleCritters, "pip")}
      list={taskList(tasks, "pip")}
      onQueue={vi.fn()}
      onStop={vi.fn()}
      onTell={vi.fn()}
      onUndo={onUndo}
      onWithdraw={vi.fn()}
      place="On Pip's computer"
    />,
  );

  return onUndo;
};

describe("TasksPanel", () => {
  it("shows a job's parts under it, and lets whoever asked stop the lot", () => {
    const job: QueuedTask = {
      ...finished,
      id: "job",
      title: "Sort the bills out",
      state: "queued",
      report: null,
      session: { id: "session-1", agent: "claude-acp" },
    };
    const part: QueuedTask = {
      ...finished,
      id: "gas",
      critterId: "clover",
      title: "Read the meter",
      state: "active",
      report: null,
      queuedBy: "pip",
      partOf: "job",
    };

    showPanel([job, part]);

    const parts = screen.getByRole("list", { name: 'Parts of "Sort the bills out"' });

    expect(parts).toHaveTextContent("Another critterRead the meterWorking");
    expect(screen.getByRole("button", { name: 'Stop "Sort the bills out"' })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: 'Take back "Sort the bills out"' })).toBeNull();
  });

  it("asks to take an agent's finished work back, on the computer that did it", () => {
    const onUndo = showPanel([finished]);

    fireEvent.click(screen.getByRole("button", { name: 'Undo "Fix the flaky test"' }));

    expect(onUndo).toHaveBeenCalledWith("t1");
  });

  it("says it's being taken back until that computer answers, then what came of it", () => {
    showPanel([{ ...finished, undo: { by: "pip-uid", atMs: 1, said: null } }]);

    expect(screen.getByRole("listitem")).toHaveTextContent("Taking its changes back");
    expect(screen.queryByRole("button", { name: 'Undo "Fix the flaky test"' })).toBeNull();
  });

  it("says what came of merging accepted work's pull request", () => {
    const said = "Its pull request wasn't merged: Pull request #7 is not mergeable";
    showPanel([{ ...finished, pullRequest: true, merge: { by: "pip-uid", atMs: 1, said } }]);

    expect(screen.getByRole("listitem")).toHaveTextContent(said);
  });
});
