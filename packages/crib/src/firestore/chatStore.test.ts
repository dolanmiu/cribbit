import { afterEach, describe, expect, it, vi } from "vitest";

import { chatSettings } from "@punktown/models";

import type { StoredChat } from "../chats/chats";
import { createChatStore } from "./chatStore";
import { db, firestore, resetFirestore } from "./fakeFirestore.test-utils";

vi.mock(
  "firebase/firestore",
  async () => (await import("./fakeFirestore.test-utils")).firestore.module,
);

afterEach(resetFirestore);

describe("createChatStore", () => {
  it("starts a pair's chat afresh in their one document, as whoever starts it", async () => {
    const store = createChatStore(db);
    const seen: (readonly StoredChat[])[] = [];
    const stop = store.watch("crib-1", (chats) => seen.push(chats), vi.fn());

    await store.start("crib-1", "uid-1", "pip", "clover");

    expect(firestore.docs.get("cribs/crib-1/chats/clover_pip")).toMatchObject({
      critters: ["pip", "clover"],
      startedBy: "uid-1",
    });
    expect(seen.at(-1)).toEqual([
      {
        id: "clover_pip",
        critters: ["pip", "clover"],
        lines: [],
        over: false,
        updatedAtMs: firestore.stampedAt,
      },
    ]);
    stop();
  });

  it("adds each line in turn, ending the chat once it's said out", async () => {
    const store = createChatStore(db);
    const chat: StoredChat = {
      id: "clover_pip",
      critters: ["pip", "clover"],
      lines: Array.from({ length: chatSettings.mostLines - 2 }, () => "Hi"),
      over: false,
      updatedAtMs: 0,
    };

    await store.start("crib-1", "uid-1", "pip", "clover");
    await store.say("crib-1", chat, "Lovely day.");

    expect(firestore.docs.get("cribs/crib-1/chats/clover_pip")).toMatchObject({
      lines: [...chat.lines, "Lovely day."],
      over: false,
    });

    await store.say("crib-1", { ...chat, lines: [...chat.lines, "Lovely day."] }, "Bye!");

    expect(firestore.docs.get("cribs/crib-1/chats/clover_pip")).toMatchObject({ over: true });
  });

  it("starts none over a chat the two have going, so neither writes over the other", async () => {
    const store = createChatStore(db);

    vi.useFakeTimers({ toFake: ["Date"], now: firestore.stampedAt + 1_000 });

    try {
      expect(await store.start("crib-1", "uid-1", "pip", "clover", "Tea?")).toBe(true);
      expect(await store.start("crib-1", "uid-2", "clover", "pip", "Cake?")).toBe(false);
      expect(firestore.docs.get("cribs/crib-1/chats/clover_pip")).toMatchObject({
        critters: ["pip", "clover"],
        lines: ["Tea?"],
      });

      await store.end("crib-1", "clover_pip");
      expect(await store.start("crib-1", "uid-2", "clover", "pip", "Cake?")).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it("ends a chat cut short", async () => {
    const store = createChatStore(db);

    await store.start("crib-1", "uid-1", "pip", "clover");
    await store.end("crib-1", "clover_pip");

    expect(firestore.docs.get("cribs/crib-1/chats/clover_pip")).toMatchObject({ over: true });
  });
});
