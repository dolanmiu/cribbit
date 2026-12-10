import { InMemoryTransport, type McpServer } from "@modelcontextprotocol/server";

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

/** A crib's boards kept in memory, as the board tools read and write them. */
export const boardsInMemory = () => {
  const held: {
    layouts: { furnitureId: string; columns: readonly string[]; lanes: readonly string[] }[];
    cards: {
      id: string;
      furnitureId: string;
      title: string;
      note: string;
      column: string;
      lane: string | null;
      critterId: string | null;
      order: number;
    }[];
  } = { layouts: [], cards: [] };

  return {
    held,
    read: async () => ({ layouts: [...held.layouts], cards: [...held.cards] }),
    lay: async (_cribId: string, _uid: string, layout: (typeof held.layouts)[number]) => {
      held.layouts = [
        ...held.layouts.filter((each) => each.furnitureId !== layout.furnitureId),
        layout,
      ];
    },
    write: async (_cribId: string, _uid: string, card: (typeof held.cards)[number]) => {
      held.cards = [...held.cards.filter(({ id }) => id !== card.id), card];
    },
    remove: async (_cribId: string, cardId: string) => {
      held.cards = held.cards.filter(({ id }) => id !== cardId);
    },
  };
};
