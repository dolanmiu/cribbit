// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { delegationSettings } from "@punktown/models";

import type { Household, HouseholdCritter } from "../firestore";
import { sampleHire } from "../hires/hires.test-utils";
import { part as partFor, task } from "../runner/tasks.test-utils";
import type { StoredRunner } from "../runningCrib";
import {
  boardsInMemory,
  connectAgent,
  errandsAtOnce,
  hiresInMemory,
  memoriesInMemory,
  sheetsInMemory,
  taskWritesSeen,
} from "./agentClient.test-utils";
import { createCribTools } from "./cribTools";

const critter = (id: string): HouseholdCritter => ({
  id,
  name: id[0].toUpperCase() + id.slice(1),
  species: "frog",
  home: `${id}-home`,
  status: "complete",
});

const runnerOf = (id: string, heartbeatAtMs: number): StoredRunner => ({
  id: `${id}-runner`,
  uid: "sam",
  displayName: "Sam",
  kind: "cli",
  home: `${id}-home`,
  capacity: 1,
  startedAtMs: 0,
  heartbeatAtMs,
});

const session = { id: "session-1", agent: "claude-acp" };
const job = task("job", { title: "Sort the bills out", state: "active", session });

/** The crib's tools for Pip's agent, which manages Bramble and is at `job`, in a household of `tasks`. */
const connect = async (
  tasks: Household["tasks"] = [job],
  more: Partial<Household> = {},
  writes: Partial<ReturnType<typeof taskWritesSeen>> = {},
) => {
  const seen = { ...taskWritesSeen(), ...writes };
  const { errands, went } = errandsAtOnce();
  const { call } = await connectAgent(
    createCribTools({
      cribId: "crib-1",
      critterId: "pip",
      uid: "uid-1",
      store: { read: vi.fn(async () => ({ furniture: [], hooks: [] })), setHook: vi.fn() },
      keepsakes: { read: vi.fn(), leave: vi.fn(), taskInHand: vi.fn() },
      boards: boardsInMemory(),
      sheets: sheetsInMemory(),
      memories: memoriesInMemory(),
      household: {
        read: async () => ({
          critters: ["pip", "bramble", "clover"].map(critter),
          runners: [runnerOf("bramble", Date.now())],
          holders: new Map([["bramble", "bramble-runner"]]),
          briefs: [],
          hires: [sampleHire("pip", "bramble")],
          ...more,
          tasks,
        }),
      },
      hires: hiresInMemory(),
      tasks: seen,
      errands,
      newId: () => "new",
    }),
  );
  const use = async (name: string, args: Record<string, unknown>) => {
    const { content, isError = false } = await call(name, args);

    return { text: content[0].text, isError };
  };

  return { use, went, ...seen };
};

const meter = {
  critter_id: "bramble",
  title: "Read the gas meter",
  instructions: "It's under the stairs. Say all five digits.",
};

describe("delegate", () => {
  it("walks over and gives a critter that works for you a part of the task in hand", async () => {
    const { use, went, queue } = await connect();

    expect(await use("delegate", { ...meter, after: ["job"] })).toEqual({
      text: "Bramble has it, as task_id new.",
      isError: false,
    });
    expect(went).toEqual([
      { tool: "Give a critter a part of your work", to: { critterId: "bramble" } },
    ]);
    expect(queue).toHaveBeenCalledExactlyOnceWith("crib-1", {
      id: "new",
      critterId: "bramble",
      title: meter.title,
      instructions: meter.instructions,
      order: 0,
      createdBy: "uid-1",
      queuedBy: "pip",
      partOf: "job",
      after: ["job"],
      agent: undefined,
      scout: false,
      pullRequest: false,
    });
  });

  it("only looks into what its own task only looks into", async () => {
    const { use, queue } = await connect([{ ...job, scout: true }]);

    await use("delegate", meter);

    expect(queue.mock.calls[0][1]).toMatchObject({ scout: true });
  });

  it("says when the critter is asleep, so the part waits", async () => {
    const { use } = await connect([job], { runners: [runnerOf("bramble", 0)] });

    expect((await use("delegate", meter)).text).toContain("Bramble is asleep");
  });

  it.each<[string, Household["tasks"], Partial<Household>, object, RegExp]>([
    ["with no task of its own", [], {}, {}, /no task under way/],
    ["to one that doesn't work for it", [job], {}, { critter_id: "clover" }, /offer_job/],
    [
      "to one that hasn't agreed to",
      [job],
      { hires: [sampleHire("pip", "bramble", { hiredAnswer: null })] },
      {},
      /doesn't work for you/,
    ],
    ["without saying what it needs to know", [job], {}, { instructions: " " }, /needs to know/],
    [
      "to one waiting on this very work",
      [{ ...job, partOf: "top" }, task("top", { critterId: "bramble", session })],
      {},
      {},
      /waiting for this very work/,
    ],
    [
      "as part of a job in too many already",
      [
        job,
        ...Array.from({ length: delegationSettings.mostParts }, (_, at) =>
          partFor(`p${at}`, { state: "done" }),
        ),
      ],
      {},
      {},
      /parts already/,
    ],
    [
      "once it's been handed down as far as work goes",
      [
        { ...job, partOf: "4" },
        ...["4", "3", "2", "1"].map((id) =>
          task(id, { critterId: "clover", partOf: String(Number(id) - 1), session }),
        ),
      ],
      {},
      {},
      /do it yourself/,
    ],
  ])("can't give work out %s", async (_when, tasks, more, ask, why) => {
    const { use, queue } = await connect(tasks, more);

    expect(await use("delegate", { ...meter, ...ask })).toEqual({
      text: expect.stringMatching(why),
      isError: true,
    });
    expect(queue).not.toHaveBeenCalled();
  });
});

describe("send_back", () => {
  const done = partFor("gas", { state: "done", report: "It says 4." });
  const ask = { task_id: "gas", title: "Read all five digits" };

  it("has the same critter put a part right next, as part of the same job", async () => {
    const { use, review, went } = await connect([
      job,
      done,
      task("other", { critterId: "bramble", order: 3 }),
    ]);

    expect((await use("send_back", { ...ask, instructions: "Bring a torch." })).text).toBe(
      "Bramble has it back, as task_id new.",
    );
    expect(went.at(-1)?.to).toEqual({ critterId: "bramble" });
    expect(review).toHaveBeenCalledExactlyOnceWith("crib-1", "gas", {
      verdict: "returned",
      uid: "uid-1",
      followUp: {
        id: "new",
        title: "Read all five digits",
        instructions: "Bring a torch.",
        order: 2,
        partOf: "job",
      },
    });
  });

  it("takes a part of an earlier go at the job into this one, while its critter still works for it", async () => {
    const earlier = { ...done, partOf: "first-go" };
    const kept = await connect([job, earlier]);
    const gone = await connect([job, earlier], { hires: [] });

    await kept.use("send_back", ask);
    expect(kept.review.mock.calls[0][2].followUp).toMatchObject({ partOf: "job" });
    expect((await gone.use("send_back", ask)).text).toMatch(/doesn't work for you/);
  });

  it("only sends back what has come in, once", async () => {
    const underWay = await connect([job, { ...done, state: "active" }]);
    const again = await connect([job, done, partFor("gas-2", { followUpOf: "gas" })]);
    const seen = await connect([job, done], {}, { review: vi.fn(async () => false) });
    const notMine = await connect([job, { ...done, queuedBy: "clover" }]);

    expect((await underWay.use("send_back", ask)).text).toMatch(/isn't in yet/);
    expect((await again.use("send_back", ask)).text).toMatch(/task_id gas-2 now/);
    expect((await seen.use("send_back", ask)).text).toMatch(/looked that part over already/);
    expect((await notMine.use("send_back", ask)).text).toMatch(/given out no part/);
  });
});

describe("tell_part and stop_part", () => {
  it("tell a part's agent something as from its manager", async () => {
    const { use, tell } = await connect([job, partFor("gas", { state: "active" })]);

    expect((await use("tell_part", { task_id: "gas", message: "It's digital." })).text).toBe(
      "Bramble has been told.",
    );
    expect(tell).toHaveBeenCalledExactlyOnceWith("crib-1", "gas", {
      text: "Pip, who you work for: It's digital.",
      uid: "uid-1",
    });
  });

  it("don't tell a part that hasn't started, is in, or hasn't heard the last thing yet", async () => {
    const ask = { task_id: "gas", message: "It's digital." };
    const told = async (...given: Parameters<typeof connect>) =>
      (await (await connect(...given)).use("tell_part", ask)).text;
    const active = partFor("gas", { state: "active" });

    expect(await told([job, partFor("gas")])).toMatch(/hasn't started/);
    expect(await told([job, partFor("gas", { state: "done" })])).toMatch(/send_back/);
    expect(await told([job, active], {}, { tell: vi.fn(async () => false) })).toMatch(
      /hasn't heard the last thing/,
    );
  });

  it("take back a part nobody has started, and stop one somebody has", async () => {
    const waiting = await connect([job, partFor("gas")]);
    const shared = await connect([job, partFor("gas", { session })]);
    const done = await connect([job, partFor("gas", { state: "done" })]);

    await waiting.use("stop_part", { task_id: "gas" });
    expect(waiting.withdraw).toHaveBeenCalledExactlyOnceWith("crib-1", "gas");
    expect(waiting.askToStop).not.toHaveBeenCalled();

    // A part its own critter has shared out waits in the queue, but has been started.
    await shared.use("stop_part", { task_id: "gas" });
    expect(shared.askToStop).toHaveBeenCalledExactlyOnceWith("crib-1", "gas", "uid-1");
    expect((await done.use("stop_part", { task_id: "gas" })).isError).toBe(true);
  });
});
