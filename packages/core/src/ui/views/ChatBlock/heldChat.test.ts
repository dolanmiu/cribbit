import { describe, expect, it } from "vitest";

import type { BlockData } from "@punktown/crib/views";

import { withNewest, withOlder } from "./heldChat";

/** Messages called `ids`, and what to ask for to get those before them. */
const chat = (ids: string, older?: string): BlockData<"chat"> => ({
  messages: [...ids].map((id) => ({
    id,
    from: "Mum",
    text: id,
    at: "2026-12-24T09:00:00Z",
    mine: false,
  })),
  older,
});
const idsOf = ({ messages }: BlockData<"chat">) => messages.map(({ id }) => id).join("");

describe("a chat read again and again", () => {
  it("keeps the messages that slid out of the newest, and where to ask for older ones", () => {
    const held = withOlder(chat("4567", "before-4"), chat("123", "before-1"));
    const now = withNewest(held, chat("6789", "before-6"));

    expect(idsOf(now)).toBe("123456789");
    expect(now.older).toBe("before-1");
  });

  it("starts again when too much was said to know what's missing", () => {
    expect(withNewest(chat("abc", "before-a"), chat("xyz", "before-x"))).toEqual(
      chat("xyz", "before-x"),
    );
    expect(idsOf(withNewest(chat(""), chat("abc")))).toBe("abc");
  });

  it("never shows a message twice when pages overlap", () => {
    expect(idsOf(withOlder(chat("cde"), chat("abc")))).toBe("abcde");
  });
});
