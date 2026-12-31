import {
  type Errand,
  freeWillSettings,
  runnerSettings,
  type StoredNeeds,
  type WhimDocument,
} from "@punktown/models";

import { chatPartners, chatWith, type StoredChat } from "../chats/chats";
import { minuteAt } from "../clock";
import type { ChatStore } from "../firestore/chatStore";
import { freeChoices } from "../freeWill/freeChoices";
import { type Whim, whimFrom, whimPrompt } from "../freeWill/whimPrompt";
import { critterNeedsAt } from "../needs/needsAt";
import { isAtLeisure } from "../runner/leisure";
import type { RunningCrib, StoredCritter } from "../runningCrib";
import { ownTimeZone } from "../timeZone";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { onlyTalk } from "./onlyTalk";
import type { OwnCalls } from "./ownCalls";

/** Everything a critter's free will reaches outside itself, so tests can stand in for each. */
export type DecidingOptions = {
  readonly cribId: string;
  /** The critter that decides. */
  readonly critterId: string;
  /** Whoever runs it, whose agent it is. */
  readonly uid: string;
  /** This runner, which decides for the critter only while it holds it. */
  readonly runnerId: string;
  /** How to start the critter's agent, or `null` when it has none, so can't decide. */
  readonly launch: readonly string[] | null;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /** An empty folder the agent decides from, so there's nothing in reach to look at. */
  readonly emptyFolder: () => Promise<string>;
  /** Who the critter is, as its agent's system prompt, as it now stands. */
  readonly role: () => Promise<string>;
  /** What each decision is a call of. */
  readonly calls: OwnCalls;
  readonly chats: Pick<ChatStore, "watch" | "start">;
  /** Whether it may decide to chat, asked afresh each time. */
  readonly willChat: () => boolean;
  /** Sends the critter to a piece to do something there, once it's free, as a player does. */
  readonly send: (furnitureId: string, errand: Errand) => Promise<void>;
  /** Stores the critter's needs with the one it has gone to see to out in the meadow. */
  readonly tend: (needs: StoredNeeds) => Promise<void>;
  /** Keeps what it chose, for the household to see and for it to remember next time. */
  readonly keep: (whim: WhimDocument) => Promise<unknown>;
  /** Tells the person what their critter chose, or why it couldn't. */
  readonly onNote: (line: string) => void;
};

export type Deciding = {
  /** Looks at the crib as it now stands, deciding what to do if there's nothing to. */
  readonly look: (crib: RunningCrib) => void;
  /** Stops any decision under way, and resolves once it has stopped. */
  readonly stop: () => Promise<void>;
};

const idleForMs = freeWillSettings.idleForSeconds * 1000;
const decideEveryMs = freeWillSettings.decideEveryMinutes * 60_000;

/** How many neighbours it's offered a chat with: those it chatted with longest ago. */
const mostNeighbours = 4;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Gives a critter a will of its own, whatever runs it. When it has had
 * nothing to do for a little while, its agent is asked, once and with little
 * thought, what it would like to do of what there is (`freeChoices`): use a
 * piece the household built, go out into the meadow, chat with a neighbour or
 * just potter. It then does it, by the same means a player sends it by, so
 * every meadow shows it going.
 *
 * It's never offered work, and its agent gets no tools, no files and an empty
 * folder, so a critter off its shift can do nothing to anything of its
 * person's. Work that comes in while it's thinking comes first, and the
 * thought is dropped. Each decision is one of the calls its person lets it
 * make a day (`calls`); with none left, it goes about its needs as a critter
 * with no agent does, until the next day.
 */
export const startDeciding = (options: DecidingOptions): Deciding => {
  const { cribId, critterId, uid, calls, launch, onNote } = options;
  let crib: RunningCrib | null = null;
  let chats: readonly StoredChat[] | null = null;
  let idleSinceMs: number | null = null;
  let lastTriedMs = -Infinity;
  let deciding: { readonly controller: AbortController; readonly done: Promise<void> } | null =
    null;
  let stopped = false;
  // What has been said of any decision that couldn't be made, so it's said once.
  const said = new Set<string>();

  const noteProblem = (error: unknown): void => {
    const line = `Couldn't decide what to do: ${messageOf(error)}`;

    if (!said.has(line)) {
      said.add(line);
      onNote(line);
    }
  };

  /** Whoever it could chat with, all of whom have a call left to answer with. */
  const neighbours = (known: RunningCrib): StoredCritter[] =>
    options.willChat()
      ? chatPartners(known, chats ?? [], critterId, Date.now(), (id) => calls.anyLeft(known, id))
      : [];

  /** What its agent says to `prompt`, given only so long to make its mind up. */
  const askAgent = async (
    prompt: string,
    command: readonly string[],
    controller: AbortController,
  ): Promise<string> => {
    const [cwd, role] = await Promise.all([options.emptyFolder(), options.role()]);
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      controller.abort();
    }, freeWillSettings.decideWithinSeconds * 1000);

    try {
      const outcome = await options.runAgent(
        command,
        onlyTalk({ prompt, cwd, role, signal: controller.signal, thinksLittle: true }),
      );

      if (late) {
        throw new Error("its agent took too long over it.");
      }

      if (!outcome.ok && !controller.signal.aborted) {
        throw new Error(outcome.summary);
      }

      return outcome.said ?? "";
    } finally {
      clearTimeout(timer);
    }
  };

  /** Does what it chose, and says whether it still could. */
  const act = async (known: RunningCrib, { choice, opening }: Whim): Promise<boolean> => {
    switch (choice.kind) {
      case "piece":
        await options.send(choice.furnitureId, choice.errand);
        return true;
      case "outdoors": {
        const critter = known.critters.find(({ id }) => id === critterId);

        if (critter === undefined) {
          return false;
        }

        const minute = minuteAt(known.clock, Date.now());
        const { levels } = critterNeedsAt(critter, minute);

        await options.tend({ levels, tending: choice.need, minute });
        return true;
      }
      case "chat":
        // Its neighbour may have found something to do, or come to chat, while it was thinking.
        return (
          neighbours(known).some(({ id }) => id === choice.critterId) &&
          (await options.chats.start(
            cribId,
            uid,
            critterId,
            choice.critterId,
            opening ?? undefined,
          ))
        );
      case "potter":
        return true;
    }
  };

  const decide = async (
    known: RunningCrib,
    critter: StoredCritter,
    command: readonly string[],
    controller: AbortController,
  ): Promise<void> => {
    const nowMs = Date.now();
    const minute = minuteAt(known.clock, nowMs);
    const needs = critterNeedsAt(critter, minute);
    const around = neighbours(known).slice(0, mostNeighbours);
    const choices = freeChoices(known, critter, needs, minute, around);

    // With nothing to choose between, it isn't worth asking.
    if (choices.length < 2 || !(await calls.take())) {
      return;
    }

    const lately = calls.freeWill(known)?.lately ?? [];
    const prompt = whimPrompt({
      crib: known,
      critter,
      needs,
      choices,
      lately,
      timeZone: ownTimeZone(),
      nowMs,
    });
    const reply = await askAgent(prompt, command, controller);

    // Something came up while it was thinking, which comes first.
    if (controller.signal.aborted || crib === null) {
      return;
    }

    const whim = whimFrom(reply, choices, critter.name);

    if (whim === null) {
      throw new Error("its agent's answer couldn't be read.");
    }

    if (await act(crib, whim)) {
      const { thought, choice } = whim;

      await options.keep({ did: choice.words, thought, atMs: Date.now() });
      onNote(`Chose for itself: ${choice.words}${thought === "" ? "" : `. “${thought}”`}`);
    }
  };

  const check = (): void => {
    const known = crib;

    if (stopped || known === null || chats === null) {
      return;
    }

    const nowMs = Date.now();
    const critter = known.critters.find(({ id }) => id === critterId);

    // Only the runner holding the critter decides for it, and only while there's nothing to do.
    if (
      critter === undefined ||
      critter.runner !== options.runnerId ||
      !isAtLeisure(known, critterId, nowMs) ||
      chatWith(chats, critterId, nowMs) !== null
    ) {
      idleSinceMs = null;
      deciding?.controller.abort();
      return;
    }

    idleSinceMs ??= nowMs;

    // What it chose last is the crib's to say, so starting its terminal again doesn't hurry it.
    const lastChoseMs = calls.freeWill(known)?.lately[0]?.atMs ?? -Infinity;

    if (
      deciding !== null ||
      launch === null ||
      !calls.anyLeft(known, critterId) ||
      nowMs - idleSinceMs < idleForMs ||
      nowMs - Math.max(lastTriedMs, lastChoseMs) < decideEveryMs
    ) {
      return;
    }

    const controller = new AbortController();

    lastTriedMs = nowMs;
    deciding = {
      controller,
      done: decide(known, critter, launch, controller)
        .catch(noteProblem)
        .finally(() => {
          deciding = null;
        }),
    };
  };

  const stopWatching = options.chats.watch(
    cribId,
    (next) => {
      chats = next;
      check();
    },
    noteProblem,
  );
  // Time passing is a change no listener hears.
  const timer = setInterval(check, runnerSettings.dutyTickSeconds * 1000);

  return {
    look: (next) => {
      crib = next;
      check();
    },
    stop: async () => {
      stopped = true;
      clearInterval(timer);
      stopWatching();
      deciding?.controller.abort();
      await deciding?.done;
    },
  };
};
