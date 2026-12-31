import { describe, expect, it } from "vitest";

import type { QueuedTask } from "@punktown/crib";
import { olderTaskDefaults } from "@punktown/models";

import { listedParts, taskList } from "./taskList";

const critters = [
  { id: "pip", name: "Pip" },
  { id: "clover", name: "Clover" },
  { id: "bramble", name: "Bramble" },
];

const task = (id: string, more: Partial<QueuedTask> = {}): QueuedTask => ({
  ...olderTaskDefaults,
  id,
  critterId: "pip",
  title: `Task ${id}`,
  state: "queued",
  order: 0,
  updatedAtMs: 0,
  ...more,
});

/** Pip's job, which its agent has started and put back in the queue for its parts. */
const job = task("job", {
  title: "Sort the bills out",
  session: { id: "session-1", agent: "claude-acp" },
  order: 5,
});

const part = (id: string, more: Partial<QueuedTask> = {}) =>
  task(id, { critterId: "clover", queuedBy: "pip", partOf: "job", ...more });

describe("taskList, of a job shared out", () => {
  it("lists who has each part and how it stands, under the job", () => {
    const [row] = taskList(
      [
        job,
        part("gas", { state: "done", title: "Read the meter" }),
        part("gas-2", { state: "active", title: "Read all of it", followUpOf: "gas" }),
        part("tax", { critterId: "bramble", title: "Find the council tax" }),
      ],
      "pip",
      critters,
    ).rows;

    expect(row.label).toBe("Shared out");
    expect(row.parts.map(({ who, title, label }) => [who, title, label])).toEqual([
      ["Clover", "Read all of it", "Working"],
      ["Bramble", "Find the council tax", "Waiting"],
    ]);
  });

  it("comes before work nobody has started, and can be told something or stopped, not taken back", () => {
    const { rows, inHand } = taskList([task("next"), job, part("gas")], "pip", critters);

    expect(rows.map(({ id }) => id)).toEqual(["job", "next"]);
    expect(rows[0]).toMatchObject({ canStop: true, canWithdraw: false });
    expect(rows[1]).toMatchObject({ canStop: false, canWithdraw: true });
    expect(inHand).toBe("job");
  });

  it("says it's stopping once someone asks, until its runner has seen to it", () => {
    const stop = { by: "sam", atMs: 1 };
    const { rows, inHand } = taskList([{ ...job, stop }, part("gas")], "pip", critters);

    expect(rows[0]).toMatchObject({ label: "Stopping", canStop: false });
    expect(inHand).toBeNull();
  });

  it("only counts the parts it has no room to list", () => {
    const parts = Array.from({ length: listedParts + 2 }, (_, order) =>
      part(`p${order}`, { order }),
    );
    const [row] = taskList([job, ...parts], "pip", critters).rows;

    expect(row.parts).toHaveLength(listedParts);
    expect(row.unlistedParts).toBe(2);
  });

  it("says whose job a part is of, to whoever has it", () => {
    const [row] = taskList([job, part("gas")], "clover", critters).rows;

    expect(row).toMatchObject({ from: "For Pip", partOf: "Sort the bills out" });
    expect(taskList([part("gas")], "clover", critters).rows[0].partOf).toBeNull();
  });
});
