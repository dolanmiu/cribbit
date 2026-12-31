import { chatIsLive, speakerOf, type StoredChat, whoseTurn } from "@punktown/crib";

/** Something said over a critter's head: its line, or `null` while its agent thinks of one. */
export type Speech = {
  readonly critterId: string;
  readonly words: string | null;
  /** Whether it's only thinking it, to itself; absent for anything said. */
  readonly isThought?: boolean;
};

/** How long the last line of a chat stays up once it's over, so a goodbye is seen. */
export const lingerMs = 10_000;

/**
 * What's being said over whose head at `nowMs`: in each chat going on, the
 * last line over the critter who said it, and a thought over the one whose
 * agent is thinking of the next. Once a chat is over, its last line stays up
 * a moment longer; one left hanging just stops.
 */
export const speechOf = (chats: readonly StoredChat[], nowMs: number): Speech[] => {
  return chats.flatMap((chat) => {
    const last = chat.lines.length - 1;
    const live = chatIsLive(chat, nowMs);
    const shown = live || (chat.over && nowMs - chat.updatedAtMs < lingerMs);
    const saying: Speech[] =
      last >= 0 && shown ? [{ critterId: speakerOf(chat, last), words: chat.lines[last] }] : [];
    const next = whoseTurn(chat, nowMs);

    return next === null ? saying : [...saying, { critterId: next, words: null }];
  });
};

/** The critters in a chat going on at `nowMs`, who meet at the bench for it. */
export const chattingAt = (chats: readonly StoredChat[], nowMs: number): ReadonlySet<string> => {
  return new Set(
    chats.filter((chat) => chatIsLive(chat, nowMs)).flatMap(({ critters }) => critters),
  );
};
