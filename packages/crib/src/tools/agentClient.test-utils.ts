import { InMemoryTransport, type McpServer } from "@modelcontextprotocol/server";
import { vi } from "vitest";

import type { HireAnswer } from "@punktown/models";

import type { ToolErrands } from "../agents/errands";
import type { HireStore } from "../firestore/hireStore";
import type { MemoryStore } from "../firestore/memoryStore";
import type { TaskWrites } from "../firestore/taskWrites";
import type { BoardCard, BoardLayout, NewLayout } from "../furniture/board";
import type { NewSheet, Sheet } from "../furniture/sheets";
import type { Destination, Neighbour } from "../ground/places/toolPlaces";
import type { StoredHire } from "../hires/hires";
import type { StoredMemory } from "../memories/memories";

/** A reply from the crib's tools, as an agent reads it. */
export type Reply = {
  readonly id: number;
  readonly result: {
    readonly content: readonly { readonly text: string }[];
    readonly isError?: boolean;
    readonly tools?: readonly { readonly name: string }[];
  };
};

/** Connects to `server` as an agent would, over MCP, and gives the ways to ask it things. */
export const connectAgent = async (server: McpServer) => {
  const [agentEnd, serverEnd] = InMemoryTransport.createLinkedPair();
  const replies = new Map<number, (reply: Reply) => void>();
  let nextId = 1;

  agentEnd.onmessage = (message) => {
    const reply = message as unknown as Reply;

    replies.get(reply.id)?.(reply);
  };
  await server.connect(serverEnd);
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

  return { request, call };
};

/**
 * A critter's errands that are over as soon as it sets off, keeping where each
 * tool sent it, and what it would say over its head of those that failed.
 */
export const errandsAtOnce = () => {
  const went: { readonly tool: string; readonly to: Destination | Neighbour }[] = [];
  const problems: string[] = [];
  let using = "";
  const errands: ToolErrands = {
    run: async (tool, signal, work, problemOf) => {
      using = tool;

      const result = await work(signal);
      const problem = problemOf(result);

      problems.push(...(problem === null ? [] : [problem]));

      return result;
    },
    goTo: async (to) => {
      went.push({ tool: using, to });
    },
  };

  return { errands, went, problems };
};

/** The writes the tools make to a crib's queue, for a test to look at, which all go through. */
export const taskWritesSeen = () => ({
  queue: vi.fn<TaskWrites["queue"]>(async () => {}),
  review: vi.fn<TaskWrites["review"]>(async () => true),
  tell: vi.fn<TaskWrites["tell"]>(async () => true),
  withdraw: vi.fn<TaskWrites["withdraw"]>(async () => {}),
  askToStop: vi.fn<TaskWrites["askToStop"]>(async () => {}),
});

/** A crib's boards kept in memory, as the board tools read and write them. */
export const boardsInMemory = () => {
  const held: { layouts: BoardLayout[]; cards: BoardCard[] } = { layouts: [], cards: [] };
  const lay = async (_cribId: string, _uid: string, layout: NewLayout) => {
    held.layouts = [
      ...held.layouts.filter((each) => each.furnitureId !== layout.furnitureId),
      { ...layout, setAtMs: 1 },
    ];
  };

  return {
    held,
    read: async () => ({ layouts: [...held.layouts], cards: [...held.cards] }),
    lay,
    write: async (_cribId: string, _uid: string, card: BoardCard) => {
      held.cards = [...held.cards.filter(({ id }) => id !== card.id), card];
    },
    remove: async (_cribId: string, cardId: string) => {
      held.cards = held.cards.filter(({ id }) => id !== cardId);
    },
    copy: async (cribId: string, uid: string, layout: NewLayout, cards: readonly BoardCard[]) => {
      await lay(cribId, uid, layout);
      held.cards = [
        ...held.cards.filter(({ furnitureId }) => furnitureId !== layout.furnitureId),
        ...cards,
      ];
    },
  };
};

/** A crib's sheets kept in memory, as the note tools read and write them. */
export const sheetsInMemory = () => {
  const held: { sheets: Sheet[] } = { sheets: [] };

  return {
    held,
    read: async () => [...held.sheets],
    write: async (_cribId: string, _uid: string, sheet: NewSheet) => {
      held.sheets = [
        ...held.sheets.filter(({ id }) => id !== sheet.id),
        { ...sheet, writtenAtMs: 1 },
      ];
    },
    remove: async (_cribId: string, sheetId: string) => {
      held.sheets = held.sheets.filter(({ id }) => id !== sheetId);
    },
  };
};

/** What critters remember, held in memory. */
export const memoriesInMemory = () => {
  const held = new Map<string, StoredMemory>();

  return {
    held,
    read: async (_cribId, critterId) => held.get(critterId) ?? null,
    write: async (_cribId, writtenBy, critterId, text) => {
      held.set(critterId, { critterId, text, writtenBy, writtenAtMs: 1 });
    },
  } satisfies Pick<MemoryStore, "read" | "write"> & { held: Map<string, StoredMemory> };
};

/**
 * Who works for whom, held in memory. An offer is answered by whatever
 * `decides` says of it, at once, or never when it says nothing.
 */
export const hiresInMemory = (
  start: readonly StoredHire[] = [],
  decides: (hire: StoredHire) => HireAnswer | null = () => null,
) => {
  const held: { hires: readonly StoredHire[] } = { hires: start };
  const others = (manager: string, hired: string) =>
    held.hires.filter((each) => each.manager !== manager || each.hired !== hired);

  return {
    held,
    watch: (_cribId, manager, hired, onChange) => {
      const report = () =>
        onChange(
          held.hires.find((each) => each.manager === manager && each.hired === hired) ?? null,
        );
      const timer = setInterval(report, 1);

      report();

      return () => clearInterval(timer);
    },
    offer: async (_cribId, _uid, { managerAnswer = null, ...offered }) => {
      const hire = { ...offered, managerAnswer, hiredAnswer: null, offeredAtMs: 1 };

      held.hires = [...others(hire.manager, hire.hired), { ...hire, hiredAnswer: decides(hire) }];
    },
    end: async (_cribId, manager, hired) => {
      held.hires = others(manager, hired);
    },
  } satisfies Pick<HireStore, "watch" | "offer" | "end"> & {
    held: { hires: readonly StoredHire[] };
  };
};
