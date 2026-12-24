// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import type { StoredChat } from "../chats/chats";
import { usualFreeWill } from "../freeWill/freeWill";
import type { RunningCrib } from "../runningCrib";
import { sampleCrib, sampleMinute, sampleRunner } from "../sampleCrib.test-utils";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { startChatter } from "./chatter";

const full = { hunger: 90, energy: 90, fun: 90, social: 90, hygiene: 90, comfort: 90 };

/**
 * The sample crib with Pip and Bramble each run by a terminal's agent, done
 * with their work, and this terminal (`runner-1`) holding Pip. Pip is off for
 * a chat unless told otherwise.
 */
const cribWith = ({ chatting = true, held = true } = {}): RunningCrib => {
  const crib = sampleCrib();

  return {
    ...crib,
    runners: [
      sampleRunner({ id: "runner-1", kind: "cli", home: "pip-home" }),
      sampleRunner({ id: "runner-2", kind: "cli", home: "bramble-home" }),
    ],
    critters: crib.critters.map((critter) =>
      critter.id === "pip"
        ? {
            ...critter,
            home: "pip-home",
            runner: held ? "runner-1" : "runner-2",
            status: "complete",
            needs: {
              tending: chatting ? "social" : null,
              minute: sampleMinute,
              levels: { ...full, social: chatting ? 30 : 90 },
            },
          }
        : critter.id === "bramble"
          ? { ...critter, home: "bramble-home", runner: "runner-2", status: "complete" }
          : critter,
    ),
  };
};

const chat = (lines: readonly string[], critters = ["pip", "bramble"]): StoredChat => {
  return { id: "bramble_pip", critters, lines, over: false, updatedAtMs: Date.now() };
};

/**
 * A chatter over an in-memory chat store, whose agent says whatever `says`
 * gives, or with `hold`, keeps thinking until it's stopped.
 */
const start = (
  crib: RunningCrib,
  {
    says = "Morning, Bramble!",
    willChat = true,
    chats = [] as StoredChat[],
    hold = false,
    /** How many calls each critter has left today. */
    calls = { pip: 9, bramble: 9 } as Record<string, number>,
    /** Whether the crib has said yet how many that is. */
    known = true,
  } = {},
) => {
  const left = { ...calls };

  let stored: readonly StoredChat[] = chats;
  let report: (chats: readonly StoredChat[]) => void = () => {};
  const asked: AgentTask[] = [];
  const notes: string[] = [];
  const store = {
    start: vi.fn(async (_cribId: string, _uid: string, critterId: string, otherId: string) => {
      stored = [chat([], [critterId, otherId])];
      report(stored);
      return true;
    }),
    say: vi.fn(async (_cribId: string, said: StoredChat, line: string) => {
      stored = [{ ...said, lines: [...said.lines, line] }];
      report(stored);
    }),
    end: vi.fn(async () => {
      stored = stored.map((each) => ({ ...each, over: true }));
      report(stored);
    }),
  };
  const runAgent = vi.fn(async (_launch: readonly string[], task: AgentTask) => {
    asked.push(task);

    if (hold) {
      await new Promise((resolve) => task.signal.addEventListener("abort", resolve));
      return { ok: false, summary: "Stopped before it finished." } satisfies AgentOutcome;
    }

    return { ok: true, summary: says || "Done.", said: says } satisfies AgentOutcome;
  });
  const chatter = startChatter({
    cribId: "crib-1",
    critterId: "pip",
    uid: "uid-1",
    runnerId: "runner-1",
    launch: ["claude-agent-acp"],
    runAgent,
    cwd: async () => "/tmp/chat",
    role: async () => "You are Pip, who loves a pun.",
    calls: {
      freeWill: () => (known ? usualFreeWill : null),
      anyLeft: (_crib, id) => (left[id] ?? 0) > 0,
      take: async () => {
        left.pip -= 1;
        return left.pip >= 0;
      },
    },
    chats: {
      ...store,
      watch: (_cribId, onChange) => {
        report = onChange;
        onChange(stored);
        return () => {};
      },
    },
    willChat: () => willChat,
    now: () => Date.now(),
    lookEveryMs: 60_000,
    onNote: (line) => notes.push(line),
  });

  chatter.look(crib);

  return { chatter, store, runAgent, asked, notes, report: (next: StoredChat[]) => report(next) };
};

let stopping: (() => Promise<void>) | null = null;

afterEach(async () => {
  await stopping?.();
  stopping = null;
});

describe("startChatter", () => {
  it("asks a neighbour run by another terminal to chat on a social break, then says the first line", async () => {
    const { chatter, store, notes } = start(cribWith());

    stopping = chatter.stop;

    expect(store.start).toHaveBeenCalledWith("crib-1", "uid-1", "pip", "bramble");
    await vi.waitFor(() => expect(store.say).toHaveBeenCalledOnce());
    expect(store.say.mock.calls[0][2]).toBe("Morning, Bramble!");
    expect(notes).toEqual(["Said to Bramble: Morning, Bramble!"]);
  });

  it("gives the agent no tools and nothing to look at, and refuses whatever it asks", async () => {
    const { chatter, store, asked } = start(cribWith());

    stopping = chatter.stop;
    await vi.waitFor(() => expect(store.say).toHaveBeenCalled());

    const [task] = asked;

    expect(task.prompt).toContain("You're playing Pip");
    expect(task).toMatchObject({
      cwd: "/tmp/chat",
      mcpServers: [],
      role: "You are Pip, who loves a pun.",
      villageToolsOnly: true,
      thinksLittle: true,
    });
    expect(
      await task.ask({ action: "Run rm -rf", detail: null, canOnce: true, canAlways: true }),
    ).toBe("no");
  });

  it("takes its turn in a chat another terminal started", async () => {
    const { chatter, store } = start(cribWith({ chatting: false }), {
      chats: [chat(["Hi Pip!"], ["bramble", "pip"])],
    });

    stopping = chatter.stop;

    await vi.waitFor(() => expect(store.say).toHaveBeenCalledOnce());
    expect(store.say.mock.calls[0][2]).toBe("Morning, Bramble!");
    expect(store.start).not.toHaveBeenCalled();
  });

  it("starts no chat off a social break, or soon after its last", async () => {
    const quiet = start(cribWith({ chatting: false }));

    stopping = quiet.chatter.stop;
    expect(quiet.store.start).not.toHaveBeenCalled();
    await quiet.chatter.stop();

    const busy = start(cribWith());

    stopping = busy.chatter.stop;
    await vi.waitFor(() => expect(busy.store.say).toHaveBeenCalled());
    busy.report([{ ...chat(["Morning, Bramble!"]), over: true }]);
    busy.chatter.look(cribWith());
    expect(busy.store.start).toHaveBeenCalledOnce();
  });

  it("ends a chat it's drawn into without asking its agent, when told not to chat", async () => {
    const { chatter, store, runAgent } = start(cribWith({ chatting: false }), {
      willChat: false,
      chats: [chat(["Hi Pip!"], ["bramble", "pip"])],
    });

    stopping = chatter.stop;

    await vi.waitFor(() => expect(store.end).toHaveBeenCalledWith("crib-1", "bramble_pip"));
    expect(runAgent).not.toHaveBeenCalled();
    expect(store.start).not.toHaveBeenCalled();
  });

  it("chats only while both have calls left for the day", async () => {
    const spent = start(cribWith(), { calls: { pip: 0, bramble: 9 } });
    const alone = start(cribWith(), { calls: { pip: 9, bramble: 0 } });
    const drawnIn = start(cribWith({ chatting: false }), {
      calls: { pip: 0, bramble: 9 },
      chats: [chat(["Hi Pip!"], ["bramble", "pip"])],
    });

    stopping = async () => {
      await Promise.all([spent, alone, drawnIn].map(({ chatter }) => chatter.stop()));
    };

    await vi.waitFor(() => expect(drawnIn.store.end).toHaveBeenCalledOnce());
    expect(drawnIn.runAgent).not.toHaveBeenCalled();
    expect(spent.store.start).not.toHaveBeenCalled();
    expect(alone.store.start).not.toHaveBeenCalled();
  });

  it("neither answers nor leaves before it knows what calls it has", async () => {
    const { chatter, runAgent, store } = start(cribWith({ chatting: false }), {
      known: false,
      chats: [chat(["Hi Pip!"], ["bramble", "pip"])],
    });

    stopping = chatter.stop;
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(runAgent).not.toHaveBeenCalled();
    expect(store.end).not.toHaveBeenCalled();
  });

  it("ends the chat when its agent has nothing to say", async () => {
    const { chatter, store } = start(cribWith(), { says: "" });

    stopping = chatter.stop;

    await vi.waitFor(() => expect(store.end).toHaveBeenCalledOnce());
    expect(store.say).not.toHaveBeenCalled();
  });

  it("stops a line under way when the terminal leaves, adding nothing to the chat", async () => {
    const { chatter, store, asked } = start(cribWith(), { hold: true });

    await vi.waitFor(() => expect(asked).toHaveLength(1));
    await chatter.stop();

    expect(asked[0].signal.aborted).toBe(true);
    expect(store.say).not.toHaveBeenCalled();
    expect(store.end).not.toHaveBeenCalled();
  });

  it("says nothing for a critter another runner holds", () => {
    const { chatter, store, runAgent } = start(cribWith({ held: false }), {
      chats: [chat(["Hi Pip!"], ["bramble", "pip"])],
    });

    stopping = chatter.stop;

    expect(store.start).not.toHaveBeenCalled();
    expect(runAgent).not.toHaveBeenCalled();
  });
});
