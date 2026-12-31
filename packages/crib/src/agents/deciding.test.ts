// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { freeWillSettings, olderTaskDefaults, runnerSettings } from "@punktown/models";

import { createChatStore } from "../firestore/chatStore";
import { db, firestore, resetFirestore } from "../firestore/fakeFirestore.test-utils";
import { createFreeWillStore } from "../firestore/freeWillStore";
import type { RunnerIdentity } from "../runner/runnerDuties";
import type { RunningCrib, StoredCritter } from "../runningCrib";
import { sampleCrib, sampleMinute, sampleRunner } from "../sampleCrib.test-utils";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { startOwnTime } from "./ownTime";

vi.mock(
  "firebase/firestore",
  async () => (await import("../firestore/fakeFirestore.test-utils")).firestore.module,
);

const path = "cribs/crib-1/freeWills/pip";
const content = { hunger: 90, energy: 90, fun: 90, social: 90, hygiene: 90, comfort: 90 };
const television = { id: "tv-1", kind: "tv", at: { x: 0, z: 0 }, rotation: 0 } as const;
const runner: RunnerIdentity = {
  id: "runner-1",
  uid: "uid-1",
  displayName: "Ada",
  kind: "cli",
  home: "pip-home",
  capacity: 1,
};

/** The sample crib with Pip and Bramble each run by a terminal's agent, done with their work. */
const cribWith = (
  pip: Partial<StoredCritter> = {},
  more: Partial<RunningCrib> = {},
): RunningCrib => {
  const crib = sampleCrib();
  const idle = {
    status: "complete",
    needs: { tending: null, minute: sampleMinute, levels: content },
  } as const;

  return {
    ...crib,
    furniture: [television],
    runners: [
      sampleRunner({ id: "runner-1", kind: "cli", home: "pip-home", uid: "uid-1" }),
      sampleRunner({ id: "runner-2", kind: "cli", home: "bramble-home", uid: "uid-2" }),
    ],
    critters: crib.critters.map((critter) =>
      critter.id === "pip"
        ? { ...critter, ...idle, home: "pip-home", runner: "runner-1", ...pip }
        : critter.id === "bramble"
          ? { ...critter, ...idle, home: "bramble-home", runner: "runner-2" }
          : critter,
    ),
    ...more,
  };
};

const freeWill = () => firestore.docs.get(path);
const running: ReturnType<typeof startOwnTime>[] = [];

/** Pip with time of its own, whose agent picks by the words of what it's offered. */
const start = ({
  picks = "Watching the television" as string | null,
  reply = {} as Record<string, unknown>,
  crib = cribWith(),
  willChat = true,
  launch = ["claude-agent-acp"] as readonly string[] | null,
} = {}) => {
  const tasks: AgentTask[] = [];
  const notes: string[] = [];
  const send = vi.fn(async () => {});
  const perform = vi.fn(async () => {});
  const own = startOwnTime({
    cribId: "crib-1",
    critterId: "pip",
    uid: "uid-1",
    runner,
    launch,
    runAgent: async (_launch, task): Promise<AgentOutcome> => {
      tasks.push(task);

      if (picks === null) {
        await new Promise((resolve) => task.signal.addEventListener("abort", resolve));
        return { ok: false, summary: "Stopped before it finished." };
      }

      const choice = Number(new RegExp(`(\\d+)\\. ${picks}`, "u").exec(task.prompt)?.[1]);
      const said = JSON.stringify({ choice, thought: "Feet up.", ...reply });

      return { ok: true, summary: said, said };
    },
    emptyFolder: async () => "/tmp/empty",
    role: async () => "You are Pip.",
    freeWills: createFreeWillStore(db),
    chats: createChatStore(db),
    willChat: () => willChat,
    send,
    writes: { perform },
    onNote: (line) => notes.push(line),
  });

  running.push(own);
  own.look(crib);

  return { own, tasks, notes, send, perform };
};

const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const tickMs = runnerSettings.dutyTickSeconds * 1000;
/** Long enough with nothing to do for a critter to decide what to do about it. */
const idleMs = freeWillSettings.idleForSeconds * 1000 + tickMs;
const everyMs = freeWillSettings.decideEveryMinutes * 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse("2026-12-24T10:00:00Z"));
});

afterEach(async () => {
  await Promise.all(running.splice(0).map((each) => each.stop()));
  resetFirestore();
  vi.useRealTimers();
});

describe("a critter with nothing to do", () => {
  it("has its agent decide what to do with little thought and nothing in reach, then does it", async () => {
    const { tasks, send, notes } = start();

    await pass(idleMs - 2 * tickMs);
    expect(tasks).toEqual([]);

    await pass(2 * tickMs);
    expect(tasks).toHaveLength(1);
    expect(tasks[0]).toMatchObject({
      cwd: "/tmp/empty",
      mcpServers: [],
      role: "You are Pip.",
      villageToolsOnly: true,
      thinksLittle: true,
    });
    expect(send).toHaveBeenCalledExactlyOnceWith("pip", "tv-1", "fun");
    expect(freeWill()).toMatchObject({
      calls: 1,
      writtenBy: "uid-1",
      lately: [{ did: "Watching the television", thought: "Feet up." }],
    });
    expect(notes).toEqual(["Chose for itself: Watching the television. “Feet up.”"]);
  });

  it("takes its time over the next, whichever terminal is running it", async () => {
    const { own, tasks, send } = start();

    await pass(idleMs);
    await own.stop();

    const again = start();

    await pass(everyMs - idleMs);
    expect([...tasks, ...again.tasks]).toHaveLength(1);

    await pass(idleMs);
    expect(again.tasks).toHaveLength(1);
    expect(again.tasks[0].prompt).toContain("Watching the television\n");
    expect(send).toHaveBeenCalledOnce();
  });

  it("goes over to a neighbour with something to say", async () => {
    start({ picks: "Chatting with Bramble", reply: { say: "Shall we plan a picnic?" } });

    await pass(idleMs);
    expect(firestore.docs.get("cribs/crib-1/chats/bramble_pip")).toMatchObject({
      critters: ["pip", "bramble"],
      lines: ["Shall we plan a picnic?"],
      over: false,
    });
    expect(freeWill()).toMatchObject({ lately: [{ did: "Chatting with Bramble" }] });
  });

  it("goes out into the meadow for what the household hasn't built", async () => {
    const levels = { ...content, energy: 40 };
    const { perform, send } = start({
      picks: "Taking a nap",
      crib: cribWith({ needs: { tending: null, minute: sampleMinute, levels } }),
    });

    await pass(idleMs);
    expect(send).not.toHaveBeenCalled();
    expect(perform).toHaveBeenCalledExactlyOnceWith(
      "crib-1",
      runner,
      expect.objectContaining({
        type: "checkpoint",
        critterId: "pip",
        needs: expect.objectContaining({ tending: "energy" }),
      }),
    );
  });

  it("isn't offered a chat with chats off, or with nobody who can answer", async () => {
    const quiet = start({ willChat: false });

    await pass(idleMs);
    expect(quiet.tasks[0].prompt).not.toContain("Bramble");
    await quiet.own.stop();
    resetFirestore();

    await createFreeWillStore(db).change("crib-1", "uid-2", "bramble", {
      kind: "limit",
      dailyLimit: 0,
    });
    const alone = start();

    await pass(idleMs);
    expect(alone.tasks[0].prompt).not.toContain("Bramble");
  });
});

describe("a critter's free will", () => {
  const limit = (dailyLimit: number, uid = "uid-1") =>
    createFreeWillStore(db).change("crib-1", uid, "pip", { kind: "limit", dailyLimit });

  it("makes no more calls a day than its person lets it, and starts again the next", async () => {
    await limit(1);
    const { own, tasks } = start();

    await pass(idleMs);
    await pass(3 * everyMs);
    expect(tasks).toHaveLength(1);

    vi.setSystemTime(Date.parse("2026-12-25T10:00:00Z"));
    own.look(cribWith());
    await pass(idleMs);
    expect(tasks).toHaveLength(2);
  });

  it("makes none with it turned off, or with no agent, or held by another runner", async () => {
    await limit(0);
    const off = start();
    const noAgent = start({ launch: null });

    await pass(everyMs);
    expect([...off.tasks, ...noAgent.tasks]).toEqual([]);

    await limit(50);
    const elsewhere = start({ crib: cribWith({ runner: "runner-2" }) });

    await off.own.stop();
    await pass(everyMs);
    expect(elsewhere.tasks).toEqual([]);
  });

  it("drops what it was thinking when work comes in", async () => {
    const { own, tasks, send, notes } = start({ picks: null });

    await pass(idleMs);
    expect(tasks).toHaveLength(1);

    own.look(
      cribWith(
        {},
        {
          tasks: [
            {
              ...olderTaskDefaults,
              id: "t1",
              critterId: "pip",
              title: "Book the dentist",
              state: "queued",
              order: 0,
              updatedAtMs: 0,
            },
          ],
        },
      ),
    );
    await pass(0);
    expect(tasks[0].signal.aborted).toBe(true);
    expect(send).not.toHaveBeenCalled();
    expect(notes).toEqual([]);
  });

  it("says once why it couldn't decide, and tries again later", async () => {
    const lost = start({ picks: "Something it can't do" });

    await pass(idleMs);
    await pass(everyMs);
    expect(lost.tasks).toHaveLength(2);
    expect(lost.send).not.toHaveBeenCalled();
    expect(lost.notes).toEqual([
      "Couldn't decide what to do: its agent's answer couldn't be read.",
    ]);
  });

  it("gives up on an agent that thinks too long", async () => {
    const { tasks, notes } = start({ picks: null });

    await pass(idleMs + freeWillSettings.decideWithinSeconds * 1000);
    expect(tasks[0].signal.aborted).toBe(true);
    expect(notes).toEqual(["Couldn't decide what to do: its agent took too long over it."]);
  });
});
