import { chatSettings, freeWillSettings, type WhimDocument } from "@punktown/models";

import { chatLine, finishedBy } from "../chats/chats";
import { jsonIn } from "../jsonIn";
import { type CritterNeeds, needOrder, needSpecs } from "../needs/needs";
import { cutTo } from "../runner/reviews";
import type { RunningCrib, StoredCritter } from "../runningCrib";
import { clockWords } from "../schedules/shiftWords";
import { wallClockAt } from "../schedules/wallClock";
import type { FreeChoice } from "./freeChoices";

/** What a critter's agent decided: which choice, why, and how it opens a chat if that's it. */
export type Whim = {
  readonly choice: FreeChoice;
  readonly thought: string;
  /** What it says first to whoever it goes to chat with; `null` for anything else. */
  readonly opening: string | null;
};

/** Where a critter is as it makes up its mind. */
export type AtLeisure = {
  readonly crib: Pick<RunningCrib, "critters" | "tasks">;
  readonly critter: Pick<StoredCritter, "id" | "name">;
  readonly needs: Pick<CritterNeeds, "levels">;
  readonly choices: readonly FreeChoice[];
  /** What it chose lately, newest first. */
  readonly lately: readonly WhimDocument[];
  readonly timeZone: string;
  readonly nowMs: number;
};

const timeWords = (timeZone: string, atMs: number): string =>
  clockWords(wallClockAt(timeZone, atMs).minutes);

/** A choice as the agent reads it; a neighbour comes with something to talk to it about. */
const lineOf = (choice: FreeChoice, crib: AtLeisure["crib"]): string => {
  if (choice.kind !== "chat") {
    return choice.words;
  }

  const species = crib.critters.find(({ id }) => id === choice.critterId)?.species ?? "critter";

  return `${choice.words} the ${species}, who lately finished: ${finishedBy(crib, choice.critterId)}`;
};

/**
 * What a critter's agent is asked when the critter has nothing to do: which
 * of its choices it fancies. It goes by who it is (its system prompt), how it
 * feels, what it finished and what it did last, and answers in one go, with
 * no tools, so a whim costs one short call.
 */
export const whimPrompt = ({
  crib,
  critter,
  needs,
  choices,
  lately,
  timeZone,
  nowMs,
}: AtLeisure): string => {
  const canChat = choices.some(({ kind }) => kind === "chat");
  const example = { choice: 1, thought: "I've earned a sit down." };

  return [
    `You're ${critter.name}, and you've no work to do, so this time is your own. It's ${timeWords(timeZone, nowMs)}.`,
    `How you feel, out of 100: ${needOrder.map((need) => `${needSpecs[need].label.toLowerCase()} ${Math.round(needs.levels[need])}`).join(", ")}. The lower one is, the more it needs seeing to.`,
    `Lately you finished: ${finishedBy(crib, critter.id)}.`,
    ...(lately.length === 0
      ? []
      : [
          `What you did with your last spare moments, latest first:\n\n${lately
            .map(({ did, atMs }) => `- ${timeWords(timeZone, atMs)}: ${did}`)
            .join("\n")}`,
        ]),
    `What you could do now:\n\n${choices.map((choice, index) => `${index + 1}. ${lineOf(choice, crib)}`).join("\n")}`,
    `Pick the one you fancy, being who you are, and rather not what you've just done. Reply with JSON alone, like this:\n\n${JSON.stringify(example)}`,
    [
      "- choice: its number.",
      `- thought: what's on your mind as you set off, in your own voice, in at most ${freeWillSettings.thoughtLength} characters.`,
      ...(canChat
        ? [
            `- say: only if you pick a chat, your first line to them, in at most ${chatSettings.lineLength} characters: an idea for the household, something about your work or theirs, or a bit of fun.`,
          ]
        : []),
    ].join("\n"),
    "The whole household can read it. Don't think it over for long, and don't do any work or use any tools.",
  ].join("\n\n");
};

const lineIn = (said: unknown): string =>
  typeof said === "string" ? said.replace(/\s+/gu, " ").trim() : "";

/**
 * What an agent's reply comes to, or `null` if it isn't one of the choices it
 * was given: an agent can say anything, and a critter only does what it can.
 */
export const whimFrom = (
  said: string,
  choices: readonly FreeChoice[],
  name: string,
): Whim | null => {
  const reply = jsonIn(said);
  const choice = choices[Number(reply?.choice) - 1];

  if (choice === undefined) {
    return null;
  }

  const thought = cutTo(lineIn(reply?.thought), freeWillSettings.thoughtLength);

  if (choice.kind !== "chat") {
    return { choice, thought, opening: null };
  }

  const opening = chatLine(lineIn(reply?.say), name);

  return opening === null ? null : { choice, thought, opening };
};
