import { collection, getDocs } from "firebase/firestore";
import { rm } from "node:fs/promises";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { createHireStore, createTaskWrites } from "@punktown/crib/firestore";
import { cribChildPath, type TaskDocument } from "@punktown/models";

import { makeRunFolder, type RunFolder, until } from "./checkout";
import { crittersOf, foundCrib, type Person, signUp, taskOf } from "./emulators";
import { marked, type RunningTerminal, startTerminal } from "./terminal";

let run: RunFolder;
let person: Person;
let cribId = "";
let terminal: RunningTerminal | null = null;
/** The checkout's own critter, which manages its two crewmates. */
let manager = "";
let team: string[] = [];

const queue = (id: string, title: string): Promise<void> =>
  createTaskWrites(person.db).queue(cribId, {
    id,
    critterId: manager,
    title,
    order: 1,
    createdBy: person.uid,
  });

/** Every part given out of `jobId`, sent back ones among them. */
const partsOf = async (jobId: string): Promise<TaskDocument[]> => {
  const { docs } = await getDocs(collection(person.db, cribChildPath(cribId, "tasks")));

  return docs.map((task) => task.data() as TaskDocument).filter(({ partOf }) => partOf === jobId);
};

beforeAll(async () => {
  run = await makeRunFolder();
  person = await signUp(run.configDir, "team@example.com");
  cribId = await foundCrib(person);
  terminal = startTerminal(["--crew", "3", "--no-refresh", "--no-chats"], run);

  const critters = await until(async () => {
    const moved = await crittersOf(person, cribId);

    expect(moved.size).toBe(3);
    return moved;
  });

  manager = [...critters.keys()].find((id) => critters.get(id)?.home === id) ?? "";
  team = [...critters.keys()].filter((id) => id !== manager);
});

afterEach((context) => {
  if (context.task.result?.state === "fail") {
    console.error(`What the terminal printed:\n${terminal?.printed().slice(-4000)}`);
  }
});

afterAll(async () => {
  await terminal?.stop();
  await rm(run.folder, { recursive: true, force: true });
});

describe("a critter that manages others", () => {
  it("has a team once each side's own agent has agreed to it", async () => {
    const hires = createHireStore(person.db);

    for (const hired of team) {
      await hires.offer(cribId, person.uid, {
        offerId: `offer-${hired}`,
        manager,
        hired,
        job: "Look after some of the bills",
      });
    }

    await until(async () => {
      const { docs } = await getDocs(collection(person.db, cribChildPath(cribId, "hires")));

      expect(docs.map((hire) => hire.data())).toEqual(
        team.map(() =>
          expect.objectContaining({
            managerAnswer: { agrees: true, why: "I'd like that." },
            hiredAnswer: { agrees: true, why: "I'd like that." },
          }),
        ),
      );
    });
  });

  it("shares a job out, is woken once it's in, sends back what falls short, and finishes", async () => {
    await queue("bills", "Sort the bills out");

    const job = await until(async () => {
      const task = await taskOf(person, cribId, "bills");

      expect(task).toMatchObject({ state: "done" });
      return task;
    });
    const parts = await partsOf("bills");

    expect(job?.report).toContain(
      "The bills are sorted: Find the council tax bill, Read all eight digits of the meter.",
    );
    // One part each, and the first again, all done by whoever was given it.
    expect(parts.map(({ title, state }) => `${title}: ${state}`).sort()).toEqual([
      "Find the council tax bill: done",
      "Read all eight digits of the meter: done",
      "Read the gas meter: done",
    ]);
    expect(new Set(parts.map(({ critterId }) => critterId))).toEqual(new Set(team));
    expect(parts.every(({ queuedBy }) => queuedBy === manager)).toBe(true);
    // The manager twice, and whoever had the first part once, carried on where they were.
    expect(await marked(run.trail, "picked-up")).toHaveLength(3);
  });

  it("stops everything it has shared out with the job itself", async () => {
    const before = await marked(run.trail, "waiting");

    await queue("slowly", "Sort the bills out, slowly");
    await until(async () => {
      expect(await marked(run.trail, "waiting")).toHaveLength(before.length + team.length);
      expect(await taskOf(person, cribId, "slowly")).toMatchObject({ state: "queued" });
    });
    await createTaskWrites(person.db).askToStop(cribId, "slowly", person.uid);

    await until(async () => {
      expect(await taskOf(person, cribId, "slowly")).toMatchObject({ state: "failed" });
      expect((await partsOf("slowly")).map(({ state }) => state)).toEqual(["failed", "failed"]);
    });
  });
});
