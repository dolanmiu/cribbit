import type { BlockData } from "@punktown/crib/views";

type Chat = BlockData<"chat">;

/**
 * A chat with `newest` read again. A service only sends so many of its newest
 * messages, so those that have slid past the start of it are kept, or the
 * chat would lose a few from its middle with every reading. When nothing
 * held is in it any more, too much was said meanwhile to know what's missing
 * in between, so it starts again from there.
 */
export const withNewest = (held: Chat, newest: Chat): Chat => {
  const now = new Set(newest.messages.map(({ id }) => id));
  const first = held.messages.findIndex(({ id }) => now.has(id));

  return first === -1 && held.messages.length > 0
    ? newest
    : { messages: [...held.messages.slice(0, first), ...newest.messages], older: held.older };
};

/** A chat with the page before it put in front, less anything it already holds. */
export const withOlder = (held: Chat, page: Chat): Chat => {
  const known = new Set(held.messages.map(({ id }) => id));

  return {
    messages: [...page.messages.filter(({ id }) => !known.has(id)), ...held.messages],
    older: page.older,
  };
};
