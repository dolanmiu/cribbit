import { chatDocumentId, chatSettings } from "@punktown/models";

import { isLive } from "../runner/runnerDuties";
import type { RunningCrib, StoredCritter } from "../runningCrib";

/** Two critters chatting on the bench, as every reader sees it. */
export type StoredChat = {
  readonly id: string;
  /** The two critters chatting, the one who started it first. */
  readonly critters: readonly string[];
  /** What's been said, in turn, starting with the first critter. */
  readonly lines: readonly string[];
  /** Whether it has ended, said out or cut short. */
  readonly over: boolean;
  /** When it last changed, by the server's clock (estimated until the server has stamped it). */
  readonly updatedAtMs: number;
};

const staleAfterMs = chatSettings.staleAfterSeconds * 1000;

/** How many of a critter's finished tasks its agent hears about, to have something to chat about. */
const recentWork = 3;

/**
 * Whether `chat` is still going at `nowMs`: not ended, not said out, and
 * added to lately. One whose other terminal has closed is soon over, without
 * anyone having to say so.
 */
export const chatIsLive = (chat: StoredChat, nowMs: number): boolean => {
  return (
    !chat.over &&
    chat.lines.length < chatSettings.mostLines &&
    nowMs - chat.updatedAtMs < staleAfterMs
  );
};

/** Who says line `index` of `chat`: the two take turns, the one who started first. */
export const speakerOf = (chat: StoredChat, index: number): string => {
  return chat.critters[index % chat.critters.length];
};

/** Who says the next line of `chat` at `nowMs`, or `null` once it's over. */
export const whoseTurn = (chat: StoredChat, nowMs: number): string | null => {
  return chatIsLive(chat, nowMs) ? speakerOf(chat, chat.lines.length) : null;
};

/** The chat `critterId` is in at `nowMs`, if any. */
export const chatWith = (
  chats: readonly StoredChat[],
  critterId: string,
  nowMs: number,
): StoredChat | null => {
  return chats.find((chat) => chat.critters.includes(critterId) && chatIsLive(chat, nowMs)) ?? null;
};

/**
 * Who `critterId` could chat with at `nowMs`: every other critter with an
 * agent (one with a home, held by a terminal still running), done with its
 * work and in no other chat, that `mayAnswer`. Every line is a turn of the
 * speaker's own agent, asked by its own terminal, so a critter no terminal
 * runs can't answer, nor can one that has made all its calls for the day.
 * The one it chatted with longest ago comes first, so chats go round the
 * household.
 */
export const chatPartners = (
  crib: RunningCrib,
  chats: readonly StoredChat[],
  critterId: string,
  nowMs: number,
  mayAnswer: (critterId: string) => boolean = () => true,
): StoredCritter[] => {
  const running = new Set(
    crib.runners.filter((runner) => isLive(runner, nowMs)).map(({ id }) => id),
  );
  const lastChatted = (otherId: string): number =>
    chats.find(({ id }) => id === chatDocumentId(critterId, otherId))?.updatedAtMs ?? 0;

  return crib.critters
    .filter(
      ({ id, home, runner, status }) =>
        id !== critterId &&
        home !== null &&
        runner !== null &&
        running.has(runner) &&
        status === "complete" &&
        chatWith(chats, id, nowMs) === null &&
        mayAnswer(id),
    )
    .sort((a, b) => lastChatted(a.id) - lastChatted(b.id) || (a.id < b.id ? -1 : 1));
};

/** A line wrapped whole in quotes, which the chat doesn't need. */
const quoted = /^(["“'‘])(.*)(["”'’])$/su;

/** `text` without quotes wrapped round the whole of it. */
const unquoted = (text: string): string => {
  const trimmed = text.trim();

  return (quoted.exec(trimmed)?.[2] ?? trimmed).trim();
};

/**
 * Tidies what an agent said into a line of the chat: on one line, without
 * the speaker's name or quotes around it (either way round), and cut to a
 * sentence or two at a word. `null` if it said nothing.
 */
export const chatLine = (said: string, name: string): string | null => {
  const flat = unquoted(said.replace(/\s+/gu, " "));
  const line = unquoted(flat.startsWith(`${name}:`) ? flat.slice(name.length + 1) : flat);
  const most = chatSettings.lineLength;

  if (line.length <= most) {
    return line.length === 0 ? null : line;
  }

  const cut = line.slice(0, most - 1);
  const atWord = cut.lastIndexOf(" ");

  return `${(atWord > most / 2 ? cut.slice(0, atWord) : cut).trimEnd()}…`;
};

/** What a critter finished most recently, newest first, as its agent might mention it. */
export const finishedBy = (crib: Pick<RunningCrib, "tasks">, critterId: string): string => {
  const titles = crib.tasks
    .filter(({ critterId: owner, state }) => owner === critterId && state === "done")
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, recentWork)
    .map(({ title }) => `"${title}"`);

  return titles.length === 0 ? "nothing yet" : titles.join(", ");
};

const nameOf = (crib: RunningCrib, critterId: string): StoredCritter | undefined => {
  return crib.critters.find(({ id }) => id === critterId);
};

/**
 * What `critterId`'s agent is asked for its next line of `chat`. It plays its
 * critter, hears what the two have finished lately so the chat is about the
 * household's real work, and is told to answer in a line without using any
 * tools: a chat is only talk, and the terminal refuses anything else it asks.
 */
export const chatPrompt = (crib: RunningCrib, chat: StoredChat, critterId: string): string => {
  const speaker = nameOf(crib, critterId);
  const partnerId = chat.critters.find((id) => id !== critterId) ?? critterId;
  const partner = nameOf(crib, partnerId);
  const name = speaker?.name ?? "a critter";
  const other = partner?.name ?? "a neighbour";
  const last = chat.lines.length === chatSettings.mostLines - 1;
  const soFar =
    chat.lines.length === 0
      ? "You're starting the chat."
      : [
          "The chat so far:",
          ...chat.lines.map(
            (line, index) => `${nameOf(crib, speakerOf(chat, index))?.name ?? "?"}: ${line}`,
          ),
        ].join("\n");

  return [
    `You're playing ${name}, a ${speaker?.species ?? "critter"} who lives in a little meadow with other critters. Each critter stands for an AI agent doing real work for its people, and you're ${name}'s. ${name} is on a break, chatting on the bench with ${other} the ${partner?.species ?? "critter"}.`,
    `Lately ${name} finished: ${finishedBy(crib, critterId)}. Lately ${other} finished: ${finishedBy(crib, partnerId)}.`,
    soFar,
    `Say ${name}'s next line to ${other}${last ? ", the last of the chat, so say goodbye" : ""}: a sentence or two, warm and in character, no more than ${chatSettings.lineLength} characters. Talk about your work, bat an idea for the household about, or just have some fun.`,
    "Reply with the line alone, without a name or quotes around it. Don't use any tools or look at any files: this is only a chat.",
  ].join("\n\n");
};
