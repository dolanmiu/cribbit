import { describe, expect, it } from "vitest";

import { sampleHire } from "../hires/hires.test-utils";
import { sampleCrib } from "../sampleCrib.test-utils";
import { promptFor } from "./taskPrompt";
import { finished, part, task } from "./tasks.test-utils";

/** A crib with nobody else in it, and nothing else to do. */
const alone = { tasks: [], critters: [], hires: [] };

describe("promptFor", () => {
  it("asks for new work in its own words, then to read and keep what its critter remembers", () => {
    expect(promptFor(task("a", { title: "Fix the flaky test" }), alone)).toBe(
      "Fix the flaky test\n\nBefore you start, read what you remember from earlier tasks with " +
        "read_memory. Before you end, if you learned something a later task would want to know, " +
        "keep it with write_memory.",
    );
  });

  it("says it can ask the others, where another critter has an agent to answer", () => {
    const { critters, tasks } = sampleCrib();
    const housing = (homes: Record<string, string>) => ({
      ...alone,
      tasks,
      critters: critters.map((critter) => ({ ...critter, home: homes[critter.id] ?? null })),
    });
    const mine = task("a", { critterId: "pip" });

    expect(promptFor(mine, housing({ pip: "h1", bramble: "h2" }))).toMatch(/ask_critter asks one/);
    expect(promptFor(mine, housing({ pip: "h1" }))).not.toMatch(/ask_critter/);
  });

  it("tells the agent which critter's agent queued work for it", () => {
    const crib = sampleCrib();
    const [pip] = crib.critters;
    const asked = task("a", { title: "Add the API route", queuedBy: pip.id });

    expect(promptFor(asked, crib)).toMatch(
      new RegExp(
        `^${pip.name}, another critter's agent in this PunkTown household, queued this task for you: Add the API route\n\n`,
      ),
    );
  });

  it("tells a follow-up's agent what the earlier work was, what came of it, and what's left", () => {
    const earlier = finished("a", {
      title: "Fix the flaky test",
      state: "failed",
      report: "Ran out of room.",
    });
    const prompt = promptFor(task("b", { title: "Try a smaller fix", followUpOf: "a" }), {
      ...alone,
      tasks: [earlier],
    });

    expect(prompt).toContain("The earlier task was: Fix the flaky test");
    expect(prompt).toContain("It didn't finish:\n\nRan out of room.");
    expect(prompt).toContain("Look at what it left before you start");
    expect(prompt).toContain("What's left to do: Try a smaller fix");
  });

  it("asks a follow-up of finished work to carry on, with nothing to look for first", () => {
    const prompt = promptFor(task("b", { title: "Cover the timer too", followUpOf: "a" }), {
      ...alone,
      tasks: [finished("a", { title: "Fix the flaky test", report: "Fixed the race." })],
    });

    expect(prompt).toContain("When it finished, its agent said:\n\nFixed the race.");
    expect(prompt).not.toContain("Look at what it left");
  });

  it("passes on a message the earlier work's agent never heard", () => {
    const earlier = finished("a", {
      state: "failed",
      report: "Cut short.",
      message: { id: "m1", text: "Use the fake clock", by: "sam", atMs: 5 },
    });
    const prompt = promptFor(task("b", { title: "Fix the flaky test", followUpOf: "a" }), {
      ...alone,
      tasks: [earlier],
    });

    expect(prompt).toContain(
      "Someone also told its agent this, which it never heard: Use the fake clock",
    );
  });
});

describe("promptFor, of a critter that manages others", () => {
  const household = {
    ...sampleCrib(),
    tasks: [],
    hires: [sampleHire("pip", "bramble", { job: "Look after the bills." })],
  };

  it("says who works for it, and to do the work itself unless it's too big or vague", () => {
    const prompt = promptFor(task("a", { title: "Sort the house out" }), household);

    expect(prompt).toMatch(/^Sort the house out\n\n/);
    expect(prompt).toContain("- Bramble (critter_id bramble): Look after the bills.");
    expect(prompt).toContain("Do this work yourself if one agent can do it well in one go");
    expect(prompt).toContain("end your turn");
  });

  it("says nothing of a team to a critter with none, or whose offer still waits", () => {
    const offered = [sampleHire("pip", "bramble", { hiredAnswer: null })];

    expect(promptFor(task("a", { critterId: "clover" }), household)).not.toContain("You manage");
    expect(promptFor(task("a"), { ...household, hires: offered })).not.toContain("You manage");
  });

  it("has work handed down as far as it goes done, not shared out again", () => {
    const tasks = [
      task("one"),
      ...["two", "three", "four"].map((id, at) =>
        task(id, { partOf: ["one", "two", "three"][at] }),
      ),
    ];

    expect(promptFor(task("a", { partOf: "three" }), { ...household, tasks })).toContain(
      "You manage",
    );
    expect(promptFor(task("a", { partOf: "four" }), { ...household, tasks })).not.toContain(
      "You manage",
    );
  });

  it("tells a part's agent what it needs to know, whose job it's a part of, and who reads its report", () => {
    const prompt = promptFor(
      part("a", {
        title: "Find the council tax",
        instructions: "The band is on last year's bill.",
      }),
      { ...household, tasks: [task("job", { state: "active", title: "Sort the bills out" })] },
    );

    expect(prompt).toContain(
      "Pip, another critter's agent in this PunkTown household, queued this task for you: " +
        "Find the council tax\n\nThe band is on last year's bill.",
    );
    expect(prompt).toContain(
      "This is a part of a bigger job that Pip, the critter you work for, has: “Sort the bills out”.",
    );
    expect(prompt).toContain("Pip, whose agent reads what you end with");
  });

  it("says how the parts stand to an agent new to a job already shared out", () => {
    const job = task("job", { title: "Sort the bills out", session: { id: "s", agent: "codex" } });
    const prompt = promptFor(job, {
      ...household,
      tasks: [job, part("a", { title: "Council tax", state: "done", report: "It's £1,840." })],
    });

    expect(prompt).toMatch(/^Sort the bills out/);
    expect(prompt).toContain("An agent before you started on this and shared parts of it out.");
    expect(prompt).toContain(
      "- “Council tax”, which Bramble has (task_id a): done. It said:\n\nIt's £1,840.",
    );
  });
});
