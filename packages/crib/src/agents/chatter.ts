import { chatSettings } from "@punktown/models";

import {
  chatIsLive,
  chatLine,
  chatPartners,
  chatPrompt,
  chatWith,
  type StoredChat,
  whoseTurn,
} from "../chats/chats";
import type { ChatStore } from "../firestore/chatStore";
import { onBreak } from "../runner/taskQueue";
import type { RunningCrib } from "../runningCrib";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { onlyTalk } from "./onlyTalk";
import type { OwnCalls } from "./ownCalls";

/** Everything the chatter reaches outside itself, so tests can stand in for each. */
export type ChatterOptions = {
  readonly cribId: string;
  /** The critter whose agent says its lines. */
  readonly critterId: string;
  /** Whoever the runner is signed in as, who starts its critter's chats. */
  readonly uid: string;
  /** This runner, which speaks only while it holds the critter. */
  readonly runnerId: string;
  /** How to start the critter's agent, or `null` when it has none, so can't chat. */
  readonly launch: readonly string[] | null;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /**
   * An empty folder the agent chats from, so there's nothing in reach to look
   * at, found when the agent first speaks, since the desktop app asks its
   * Rust side for it.
   */
  readonly cwd: () => Promise<string>;
  /** Who the critter is, as its agent's system prompt, as it now stands. */
  readonly role: () => Promise<string>;
  /** What each line is a call of: a critter with none left today says nothing. */
  readonly calls: Pick<OwnCalls, "freeWill" | "anyLeft" | "take">;
  readonly chats: Pick<ChatStore, "watch" | "start" | "say" | "end">;
  /**
   * Whether the agent may chat, asked afresh each time, so a runner can turn
   * chats off while it runs. Without it, the chatter ends any chat it's drawn into.
   */
  readonly willChat: () => boolean;
  readonly now: () => number;
  /** How often to see whether a break has begun, since time passing writes nothing. */
  readonly lookEveryMs: number;
  /** Tells the person what their agent said, or why it couldn't chat. */
  readonly onNote: (line: string) => void;
};

export type Chatter = {
  /** Looks at the crib as it now stands, starting a chat or taking a turn if it's time. */
  readonly look: (crib: RunningCrib) => void;
  /** Stops any line under way, and resolves once it has stopped. */
  readonly stop: () => Promise<void>;
};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Lets a critter chat with its neighbours, agent to agent, whichever runner
 * runs it: the terminal or the desktop app. When the critter goes off for a
 * chat on a social break, the chatter asks another critter run by an agent to
 * chat (`chatPartners`), as the critter may also decide to by itself
 * (`startDeciding`); then whenever it's this critter's turn, it asks the
 * critter's agent for its line (`chatPrompt`), and the other critter's runner
 * does the same for its own.
 *
 * Every line is an agent's turn, which costs tokens, so each is one of the
 * calls its person lets it make a day (`calls`), a chat is at most
 * `chatSettings.mostLines` long, and the chatter starts one at most every
 * `startEveryMinutes`. A critter with no calls left, or whose runner won't
 * chat (`willChat`, such as a terminal run with `--no-chats`), ends any it's
 * drawn into without a word. A chat is only talk: the agent gets no tools and
 * an empty folder, and is refused anything it asks to do.
 */
export const startChatter = (options: ChatterOptions): Chatter => {
  const { cribId, critterId, now } = options;
  const startEveryMs = chatSettings.startEveryMinutes * 60_000;
  const note = (error: unknown): void => options.onNote(`Couldn't chat: ${messageOf(error)}`);
  let crib: RunningCrib | null = null;
  let chats: readonly StoredChat[] | null = null;
  let speaking: { readonly controller: AbortController; readonly done: Promise<void> } | null =
    null;
  let lastStartedMs = -Infinity;
  let stopped = false;

  const speak = async (
    chat: StoredChat,
    launch: readonly string[],
    signal: AbortSignal,
  ): Promise<void> => {
    const named = (id: string): string =>
      crib?.critters.find((critter) => critter.id === id)?.name ?? "";
    const prompt = crib === null ? "" : chatPrompt(crib, chat, critterId);
    const nothing: AgentOutcome = { ok: false, summary: "" };
    const outcome = (await options.calls.take())
      ? await Promise.all([options.cwd(), options.role()])
          .then(([cwd, role]) =>
            options.runAgent(launch, onlyTalk({ prompt, cwd, role, signal, thinksLittle: true })),
          )
          .catch(() => nothing)
      : nothing;
    const line = outcome.ok ? chatLine(outcome.said ?? "", named(critterId)) : null;
    const current = chats?.find(({ id }) => id === chat.id);

    // The chat may have ended, or started over, while the agent thought.
    if (
      stopped ||
      current === undefined ||
      current.lines.length !== chat.lines.length ||
      !chatIsLive(current, now())
    ) {
      return;
    }

    if (line === null) {
      await options.chats.end(cribId, chat.id);
      return;
    }

    await options.chats.say(cribId, current, line);
    options.onNote(`Said to ${named(chat.critters.find((id) => id !== critterId) ?? "")}: ${line}`);
  };

  const check = (): void => {
    if (stopped || crib === null || chats === null || speaking !== null) {
      return;
    }

    // Only the runner holding the critter speaks for it.
    if (crib.critters.find(({ id }) => id === critterId)?.runner !== options.runnerId) {
      return;
    }

    // Until the crib has said what calls it has left, it can't tell whether it may answer.
    if (options.calls.freeWill(crib) === null) {
      return;
    }

    const nowMs = now();
    const mine = chatWith(chats, critterId, nowMs);
    const mayCall = options.calls.anyLeft(crib, critterId);
    const launch = options.willChat() && mayCall ? options.launch : null;

    if (mine !== null) {
      if (whoseTurn(mine, nowMs) !== critterId) {
        return;
      }

      if (launch === null) {
        options.chats.end(cribId, mine.id).catch(note);
        return;
      }

      const controller = new AbortController();
      const done = speak(mine, launch, controller.signal)
        .catch(note)
        .finally(() => {
          speaking = null;
          check();
        });

      speaking = { controller, done };
      return;
    }

    if (
      launch === null ||
      nowMs - lastStartedMs < startEveryMs ||
      onBreak(crib, critterId, nowMs) !== "social"
    ) {
      return;
    }

    const known = crib;
    const [partner] = chatPartners(known, chats, critterId, nowMs, (id) =>
      options.calls.anyLeft(known, id),
    );

    if (partner !== undefined) {
      lastStartedMs = nowMs;
      options.chats.start(cribId, options.uid, critterId, partner.id).catch(note);
    }
  };

  const stopWatching = options.chats.watch(
    cribId,
    (next) => {
      chats = next;
      check();
    },
    note,
  );
  const timer = setInterval(check, options.lookEveryMs);

  return {
    look: (next) => {
      crib = next;
      check();
    },
    stop: async () => {
      stopped = true;
      clearInterval(timer);
      stopWatching();
      speaking?.controller.abort();
      await speaking?.done;
    },
  };
};
