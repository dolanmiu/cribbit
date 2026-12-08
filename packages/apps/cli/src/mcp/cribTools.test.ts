// @vitest-environment node
import { InMemoryTransport } from "@modelcontextprotocol/server";
import { describe, expect, it, vi } from "vitest";

import type {
  NewHook,
  NewKeepsake,
  StandingPiece,
  StoredHook,
  StoredKeepsake,
  TaskInHand,
} from "@cribbit/crib/firestore";

import { createCribTools } from "./cribTools";

const calendar: StandingPiece = { id: "cal", kind: "calendar", at: { x: 0, z: 4 }, rotation: 0 };
const rug: StandingPiece = { id: "rug", kind: "rug", at: { x: 2, z: 4 }, rotation: 0 };

type Reply = {
  readonly id: number;
  readonly result: {
    readonly content: readonly { readonly text: string }[];
    readonly isError?: boolean;
    readonly tools?: readonly { readonly name: string }[];
  };
};

/** The crib's tools, as an agent reaches them over MCP, on a crib holding `furniture`. */
const connect = async (
  furniture: readonly StandingPiece[],
  hooks: readonly StoredHook[] = [],
  { inHand = null, kept = [] }: { inHand?: TaskInHand | null; kept?: StoredKeepsake[] } = {},
) => {
  const written: NewHook[] = [];
  const left: NewKeepsake[] = [];
  const keepsakes = {
    read: vi.fn(async () => kept),
    leave: vi.fn(async (_cribId: string, _uid: string, keepsake: NewKeepsake) => {
      left.push(keepsake);
    }),
    taskInHand: vi.fn(async () => inHand),
  };
  const store = {
    read: vi.fn(async () => ({ furniture, hooks })),
    setHook: vi.fn(async (_cribId: string, _uid: string, hook: NewHook) => {
      written.push(hook);
    }),
  };
  const [agentEnd, serverEnd] = InMemoryTransport.createLinkedPair();
  const replies = new Map<number, (reply: Reply) => void>();
  let nextId = 1;

  agentEnd.onmessage = (message) => {
    const reply = message as unknown as Reply;

    replies.get(reply.id)?.(reply);
  };
  await createCribTools({
    cribId: "crib-1",
    critterId: "pip",
    uid: "uid-1",
    store,
    keepsakes,
    newId: () => `k${left.length + 1}`,
  }).connect(serverEnd);
  await agentEnd.start();

  const request = (method: string, params: Record<string, unknown>): Promise<Reply> => {
    const id = nextId++;

    return new Promise((resolve) => {
      replies.set(id, resolve);
      void agentEnd.send({ jsonrpc: "2.0", id, method, params });
    });
  };

  await request("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "test agent", version: "1" },
  });
  await agentEnd.send({ jsonrpc: "2.0", method: "notifications/initialized" });

  const call = async (name: string, args: Record<string, unknown> = {}) =>
    (await request("tools/call", { name, arguments: args })).result;

  return { request, call, store, written, left };
};

describe("createCribTools", () => {
  it("offers an agent the crib's furniture and a way to show something on it", async () => {
    const { request } = await connect([calendar]);
    const { result } = await request("tools/list", {});

    expect(result.tools?.map(({ name }) => name)).toEqual([
      "list_furniture",
      "set_hook",
      "leave_keepsake",
      "list_keepsakes",
    ]);
  });

  it("lists each piece with its hooks, what they show and how they were wired", async () => {
    const { call } = await connect(
      [calendar, rug],
      [
        {
          furnitureId: "cal",
          hook: "today",
          value: "Stand-up at 10",
          wiring: "Google Calendar",
          everyMinutes: 60,
          critterId: "pip",
          setAtMs: 1,
        },
      ],
    );
    const listed = JSON.parse((await call("list_furniture")).content[0].text);

    expect(listed).toEqual([
      {
        id: "cal",
        name: "Calendar",
        hooks: [
          expect.objectContaining({
            hook: "today",
            kind: "text",
            value: "Stand-up at 10",
            wiring: "Google Calendar",
            every_minutes: 60,
          }),
        ],
      },
      { id: "rug", name: "Rug", hooks: [] },
    ]);
  });

  it("shows a value on a hook, as the critter whose agent wired it", async () => {
    const { call, written } = await connect([calendar]);
    const result = await call("set_hook", {
      furniture_id: "cal",
      hook: "today",
      value: "Stand-up at 10, lunch with Sam",
      wiring: "Google Calendar MCP: today's events on the primary calendar",
      every_minutes: 120,
    });

    expect(result.isError).toBeFalsy();
    expect(result.content[0].text).toBe("The Calendar now shows Stand-up at 10, lunch with Sam.");
    expect(written).toEqual([
      {
        furnitureId: "cal",
        hook: "today",
        value: "Stand-up at 10, lunch with Sam",
        wiring: "Google Calendar MCP: today's events on the primary calendar",
        everyMinutes: 120,
        critterId: "pip",
      },
    ]);
  });

  it("turns a wrong hook back with a reason the agent can act on, writing nothing", async () => {
    const { call, written } = await connect([calendar, rug]);
    const refused = async (args: Record<string, unknown>) => {
      const result = await call("set_hook", {
        furniture_id: "cal",
        hook: "today",
        value: "Lunch",
        wiring: "by hand",
        ...args,
      });

      expect(result.isError).toBe(true);

      return result.content[0].text;
    };

    expect(await refused({ furniture_id: "sofa" })).toBe(
      "There's no piece sofa in the crib: list_furniture lists them.",
    );
    expect(await refused({ furniture_id: "rug" })).toBe("The Rug has no hooks.");
    expect(await refused({ hook: "tomorrow" })).toBe("The Calendar's hooks are today.");
    expect(await refused({ every_minutes: 5 })).toBe("every_minutes is 0, or from 60 to 10080.");
    expect(await refused({ wiring: " " })).toBe(
      "Say how you wired it up, in up to 300 characters.",
    );
    expect(await refused({ value: "x".repeat(121) })).toBe("Keep it to 120 characters.");
    expect(written).toEqual([]);
  });

  it("leaves a keepsake with the task in hand, wherever it's kept", async () => {
    const { call, left } = await connect([], [], {
      inHand: { id: "t1", title: "Write the Q3 roadmap" },
    });
    const reply = await call("leave_keepsake", {
      title: "Q3 roadmap in Notion",
      where: " https://www.notion.so/q3-roadmap ",
    });

    expect(reply.content[0].text).toBe(
      'Left "Q3 roadmap in Notion" with the task "Write the Q3 roadmap".',
    );
    expect(left).toEqual([
      {
        id: "k1",
        taskId: "t1",
        critterId: "pip",
        title: "Q3 roadmap in Notion",
        place: "web",
        where: "https://www.notion.so/q3-roadmap",
      },
    ]);
  });

  it("turns a keepsake back that no one could open, or that no task is in hand for", async () => {
    const { call, left } = await connect([], [], {
      inHand: { id: "t1", title: "Write the Q3 roadmap" },
    });
    const idle = await connect([]);

    expect(
      await call("leave_keepsake", { title: "Roadmap", where: "javascript:alert(1)" }),
    ).toMatchObject({ isError: true });
    expect(
      await idle.call("leave_keepsake", { title: "Roadmap", where: "/home/sam/roadmap.md" }),
    ).toMatchObject({
      isError: true,
      content: [{ text: expect.stringContaining("none is in hand") }],
    });
    expect([...left, ...idle.left]).toEqual([]);
  });

  it("lists what earlier tasks left, newest first", async () => {
    const earlier: StoredKeepsake = {
      id: "k1",
      taskId: "t1",
      critterId: "pip",
      title: "Notes",
      place: "file",
      where: "/home/sam/notes.md",
      leftAtMs: 0,
    };
    const { call } = await connect([], [], {
      kept: [earlier, { ...earlier, id: "k2", title: "Roadmap", leftAtMs: 60_000 }],
    });
    const listed = JSON.parse((await call("list_keepsakes")).content[0].text) as {
      title: string;
      kept: string;
    }[];

    expect(listed.map(({ title, kept }) => [title, kept])).toEqual([
      ["Roadmap", "as a file"],
      ["Notes", "as a file"],
    ]);
  });
});
