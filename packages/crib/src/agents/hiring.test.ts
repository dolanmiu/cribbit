// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import type { StoredBrief } from "../briefs/briefs";
import type { HireStore } from "../firestore/hireStore";
import type { StoredHire } from "../hires/hires";
import { sampleHire } from "../hires/hires.test-utils";
import type { RunningCrib } from "../runningCrib";
import { sampleCrib, sampleRunner } from "../sampleCrib.test-utils";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { startHiring } from "./hiring";

/** The sample crib, with this terminal (`runner-1`) holding Bramble unless told otherwise. */
const cribWith = (hires: readonly StoredHire[], held = true): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    hires,
    runners: [sampleRunner({ id: "runner-1", kind: "cli", home: "bramble-home" })],
    critters: crib.critters.map((critter) => ({
      ...critter,
      home: `${critter.id}-home`,
      runner: critter.id === "bramble" && held ? "runner-1" : "runner-2",
    })),
  };
};

const offer = (more: Partial<StoredHire> = {}): StoredHire =>
  sampleHire("pip", "bramble", { job: "Look after the bills.", hiredAnswer: null, ...more });

const briefs: readonly StoredBrief[] = [
  { critterId: "bramble", prompt: "You love sums.", workstation: "computer", writtenBy: "uid-1" },
  { critterId: "pip", prompt: "You run the house.", workstation: "computer", writtenBy: "uid-2" },
];

/** Bramble deciding, whose agent says whatever `says` gives, or keeps thinking with `hold`. */
const start = ({
  crib = cribWith([offer()]),
  says = '{"agree": true, "why": "I love sums."}',
  hold = false,
  launch = ["claude-agent-acp"] as readonly string[] | null,
} = {}) => {
  const tasks: AgentTask[] = [];
  const notes: string[] = [];
  const answer = vi.fn<HireStore["answer"]>(async () => true);
  const hiring = startHiring({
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
    hires: { answer },
    brief: async (id) => briefs.find(({ critterId }) => critterId === id) ?? null,
    onNote: (line) => notes.push(line),
  });

  hiring.look(crib);

  return { hiring, answer, tasks, notes };
};

describe("startHiring", () => {
  it("has the critter's own agent decide on a job, from who both of them are", async () => {
    const { answer, tasks, notes } = start();

    await vi.waitFor(() =>
      expect(answer).toHaveBeenCalledWith("crib-1", offer(), "hired", {
        agrees: true,
        why: "I love sums.",
      }),
    );
    expect(tasks[0].role).toContain("You love sums.");
    expect(tasks[0].prompt).toContain("You're offered a job working for Pip.");
    expect(tasks[0].prompt).toContain("Look after the bills.");
    expect(tasks[0].prompt).toContain("You run the house.");
    expect(tasks[0]).toMatchObject({ mcpServers: [], villageToolsOnly: true });
    await vi.waitFor(() => expect(notes).toEqual(["Agreed to work for Pip: I love sums."]));
  });

  it("asks a manager somebody else suggested one to, telling it who's on its team", async () => {
    const suggested = sampleHire("bramble", "clover", {
      job: "Water the plants.",
      managerAnswer: null,
    });
    const { answer, tasks } = start({
      crib: cribWith([sampleHire("bramble", "pip", { job: "Do the shopping." }), suggested]),
      says: 'Hmm. {"agree": false, "why": "Pip could do that."}',
    });

    await vi.waitFor(() =>
      expect(answer).toHaveBeenCalledWith("crib-1", suggested, "manager", {
        agrees: false,
        why: "Pip could do that.",
      }),
    );
    expect(tasks[0].prompt).toContain("Someone suggests that Clover works for you.");
    expect(tasks[0].prompt).toContain("- Pip: Do the shopping.");
  });

  it("takes a reply that's neither yes nor no as a no", async () => {
    const { answer } = start({ says: "What a lovely offer!" });

    await vi.waitFor(() =>
      expect(answer).toHaveBeenCalledWith("crib-1", offer(), "hired", {
        agrees: false,
        why: "I couldn't make up my mind.",
      }),
    );
  });

  it("turns down an offer that would go round in a circle without troubling the agent", async () => {
    const { answer, tasks } = start({ crib: cribWith([sampleHire("bramble", "pip"), offer()]) });

    await vi.waitFor(() =>
      expect(answer).toHaveBeenCalledWith("crib-1", offer(), "hired", {
        agrees: false,
        why: "Pip works under Bramble, so it can't manage it too.",
      }),
    );
    expect(tasks).toEqual([]);
  });

  it("leaves an offer be when another runner holds it, it has no agent, or it's settled", async () => {
    const elsewhere = start({ crib: cribWith([offer()], false) });
    const agentless = start({ launch: null });
    const settled = start({ crib: cribWith([sampleHire("pip", "bramble")]) });

    await Promise.resolve();
    [elsewhere, agentless, settled].forEach(({ tasks, answer }) => {
      expect(tasks).toEqual([]);
      expect(answer).not.toHaveBeenCalled();
    });
  });

  it("decides on each offer once, and stops thinking when it's taken back", async () => {
    const { hiring, tasks, answer, notes } = start({ hold: true });

    await vi.waitFor(() => expect(tasks).toHaveLength(1));
    hiring.look(cribWith([offer()]));
    expect(tasks).toHaveLength(1);

    hiring.look(cribWith([]));
    await vi.waitFor(() => expect(tasks[0].signal.aborted).toBe(true));
    await hiring.stop();
    expect(answer).not.toHaveBeenCalled();
    expect(notes).toEqual([]);
  });
});
