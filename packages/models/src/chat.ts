import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How agent chats are kept small. Every line is a turn of a real agent,
 * which costs tokens, so a chat is a few lines long, a terminal starts one at
 * most every so often however fast the meadow runs, and one left hanging
 * (its other terminal closed) is soon over.
 */
export const chatSettings = {
  /** The most lines in one chat: three each, so a chat costs at most six agent turns. */
  mostLines: 6,
  /** The longest line, about a sentence or two. */
  lineLength: 160,
  /** A chat nobody has added to for this long is over. */
  staleAfterSeconds: 180,
  /** The fewest real minutes between the chats one terminal starts. */
  startEveryMinutes: 30,
} as const;

/**
 * Two critters chatting on the bench, under `cribs/{cribId}/chats/{chatId}`,
 * with the id from `chatDocumentId`. Each line is said by a real agent: the
 * terminal running each critter asks its own agent for the next line in turn,
 * so a chat between two critters is two agents talking. The critters take
 * turns, the one who started first, so who said each line follows from its
 * place.
 *
 * A pair keeps one document, started over for each new chat, so chats never
 * pile up.
 */
export type ChatDocument = {
  /** The two critters chatting, the one who started it first. */
  readonly critters: readonly string[];
  /** What's been said, in turn. */
  readonly lines: readonly string[];
  /** Whether it has ended, said out or cut short. */
  readonly over: boolean;
  readonly startedBy: string;
  readonly startedAt: Timestamp;
  readonly updatedAt: Timestamp;
};

export const chatSchema: DocumentSchema<ChatDocument> = {
  critters: { kind: "list", maxSize: 2 },
  lines: { kind: "list", maxSize: chatSettings.mostLines },
  over: { kind: "bool" },
  startedBy: { kind: "string", maxLength: limits.id },
  startedAt: { kind: "timestamp" },
  updatedAt: { kind: "timestamp" },
};

/** The one chat document a pair of critters keeps, whichever of them starts a chat. */
export const chatDocumentId = (critterId: string, otherId: string): string => {
  return [critterId, otherId].sort().join("_");
};
