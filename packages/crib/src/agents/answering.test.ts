// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { StoredBrief } from "../briefs/briefs";
import type { StoredConsult } from "../consults/consults";
import type { StoredMemory } from "../memories/memories";
import type { RunningCrib } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { startAnswering } from "./answering";
import { createCallers } from "./callers";

/** The sample crib, with this terminal (`runner-1`) holding Bramble unless told otherwise. */
const cribWith = (held = true): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    runners: [sampleRunner({ id: "runner-1", kind: "cli", home: "bramble-home" })],
    critters: crib.critters.map((critter) =>
      critter.id === "bramble"
        ? { ...critter, home: "bramble-home", runner: held ? "runner-1" : "runner-2" }
        : critter,
    ),
  };
};

const consult = (askId: string, from = "pip", more: Partial<StoredConsult> = {}) => ({
  askId,
  from,
  to: "bramble",
  question: `${askId}?`,
  answer: null,
  over: false,
  askedAtMs: Date.now(),
  updatedAtMs: Date.now(),
  ...more,
});

const brief: StoredBrief = {
  critterId: "bramble",
  prompt: "You look after the boiler.",
  workstation: "computer",
  writtenBy: "uid-1",
};

const memory: StoredMemory = {
  critterId: "bramble",
  text: "The boiler is serviced every March.",
  writtenBy: "uid-1",
  writtenAtMs: 1,
};

/**
 * Bramble answering over an in-memory store, whose agent says whatever `says`
 * gives, or with `hold`, keeps thinking until it's stopped.
 */
const start = ({
  asked = [] as StoredConsult[],
  crib = cribWith(),
  says = "In March.",
  hold = false,
  launch = ["claude-agent-acp"] as readonly string[] | null,
  described = brief as StoredBrief | null,
  remembered = null as StoredMemory | null,
} = {}) => {
  let stored: readonly StoredConsult[] = asked;
  let report: (consults: readonly StoredConsult[]) => void = () => {};
  const tell = (next: readonly StoredConsult[]) => {
    stored = next;
    report(stored);
  };
  const tasks: AgentTask[] = [];
  const notes: string[] = [];
  const answer = vi.fn(async (_cribId: string, from: string, said: string | null) =>
    tell(stored.map((each) => (each.from === from ? { ...each, answer: said, over: true } : each))),
  );
  const answering = startAnswering({
    cribId: "crib-1",
    critterId: "bramble",
    uid: "uid-1",
    runnerId: "runner-1",
    launch,
    runAgent: async (_launch, task): Promise<AgentOutcome> => {
      tasks.push(task);

      if (hold) {
        await new Promise((resolve) => task.signal.addEventListener("abort", resolve));
        return { ok: false, summary: "Stopped before it finished." };
      }

      return { ok: true, summary: says, said: says };
    },
    emptyFolder: async () => "/tmp/empty",
    consults: {
      answer,
      watch: (_cribId, onChange) => {
        report = onChange;
        onChange(stored);
        return () => {};
      },
    },
    memory: async () => remembered,
    brief: async () => described,
    receive: createCallers().receive,
    onNote: (line) => notes.push(line),
  });

  answering.look(crib);

  return { answering, answer, tasks, notes, tell };
};

describe("startAnswering", () => {
  it("has the critter's own agent answer, as who its person says it is", async () => {
    const { answer, tasks, notes } = start({ asked: [consult("When")] });

    await vi.waitFor(() => expect(answer).toHaveBeenCalledWith("crib-1", "pip", "In March."));
    expect(tasks[0].prompt).toContain("When?");
    expect(tasks[0].role).toContain("You look after the boiler.");
    expect(notes).toEqual(["Told Pip: In March."]);
  });

  it("gives the agent nothing to look anything up with, even at a computer", async () => {
    const { tasks } = start({ asked: [consult("When")] });

    await vi.waitFor(() => expect(tasks).toHaveLength(1));
    expect(tasks[0]).toMatchObject({
      cwd: "/tmp/empty",
      mcpServers: [],
      villageToolsOnly: true,
    });
    expect(
      await tasks[0].ask({ action: "Read a file", detail: null, canOnce: true, canAlways: true }),
    ).toBe("no");
  });

  it("answers from what the critter remembers", async () => {
    const { tasks } = start({ asked: [consult("When")], remembered: memory });

    await vi.waitFor(() => expect(tasks).toHaveLength(1));
    expect(tasks[0].prompt).toContain("The boiler is serviced every March.");
  });

  it("doesn't go by who somebody else says it is, or what they had it remember", async () => {
    const { tasks } = start({
      asked: [consult("When")],
      described: { ...brief, writtenBy: "someone-else" },
      remembered: { ...memory, writtenBy: "someone-else" },
    });

    await vi.waitFor(() => expect(tasks).toHaveLength(1));
    expect(tasks[0].role).toBeUndefined();
    expect(tasks[0].prompt).toContain("You don't remember anything from earlier tasks.");
  });

  it("sees to one neighbour at a time, whoever asked first ahead", async () => {
    const { answer } = start({
      asked: [
        consult("Second", "clover", { askedAtMs: Date.now() - 1000 }),
        consult("First", "pip", { askedAtMs: Date.now() - 2000 }),
      ],
    });

    await vi.waitFor(() => expect(answer).toHaveBeenCalledTimes(2));
    expect(answer.mock.calls.map(([, from]) => from)).toEqual(["pip", "clover"]);
  });

  it("leaves it to the runner that holds the critter", async () => {
    const { answering, answer, tasks } = start({
      asked: [consult("When")],
      crib: cribWith(false),
    });

    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(tasks).toEqual([]);

    answering.look(cribWith());
    await vi.waitFor(() => expect(answer).toHaveBeenCalledOnce());
  });

  it("says at once that it can't, with no agent to answer or nothing to say", async () => {
    const without = start({ asked: [consult("When")], launch: null });
    const silent = start({ asked: [consult("When")], says: "  " });

    await vi.waitFor(() => expect(without.answer).toHaveBeenCalledWith("crib-1", "pip", null));
    await vi.waitFor(() => expect(silent.answer).toHaveBeenCalledWith("crib-1", "pip", null));
    expect(without.tasks).toEqual([]);
  });

  it("stops thinking once whoever asked gives up, and tells nobody", async () => {
    const { answer, tasks, tell } = start({ asked: [consult("When")], hold: true });

    await vi.waitFor(() => expect(tasks).toHaveLength(1));
    tell([consult("When", "pip", { over: true })]);

    await vi.waitFor(() => expect(tasks[0].signal.aborted).toBe(true));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(answer).not.toHaveBeenCalled();
  });

  it("tells whoever is waiting that it can't as its terminal closes", async () => {
    const { answering, answer, tasks } = start({ asked: [consult("When")], hold: true });

    await vi.waitFor(() => expect(tasks).toHaveLength(1));
    await answering.stop();

    expect(answer).toHaveBeenCalledWith("crib-1", "pip", null);
  });
});
