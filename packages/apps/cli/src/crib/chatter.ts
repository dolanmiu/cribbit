import {
  chatIsLive,
  chatLine,
  chatPartner,
  chatPrompt,
  chatWith,
  onBreak,
  type RunningCrib,
  type StoredChat,
  whoseTurn,
} from "@cribbit/crib";
import type { AgentOutcome, AgentTask } from "@cribbit/crib/agents";
import type { ChatStore } from "@cribbit/crib/firestore";
import { chatSettings } from "@cribbit/models";

/** Everything the chatter reaches outside itself, so tests can stand in for each. */
export type ChatterOptions = {
  readonly cribId: string;
  /** The checkout's critter, whose agent says its lines. */
  readonly critterId: string;
  /** Whoever the terminal is signed in as, who starts its critter's chats. */
  readonly uid: string;
  /** This terminal's runner, which speaks only while it holds the critter. */
  readonly runnerId: string;
  /** How to start the critter's agent, or `null` when it has none, so can't chat. */
  readonly launch: readonly string[] | null;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /** An empty folder the agent chats from, so there's nothing in reach to look at. */
  readonly cwd: string;
  readonly chats: Pick<ChatStore, "watch" | "start" | "say" | "end">;
  /** Whether the agent may chat. Without it, the chatter ends any chat it's drawn into. */
  readonly willChat: boolean;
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
 * Lets the checkout's critter chat with its neighbours on its social breaks,
 * agent to agent. When the critter goes off for a chat, the chatter asks
 * another critter run by a terminal to chat (`chatPartner`); then whenever
 * it's this critter's turn, it asks the critter's agent for its line
 * (`chatPrompt`), and the other terminal does the same for its own.
 *
 * Every line is an agent's turn, which costs tokens, so a chat is at most
 * `chatSettings.mostLines` long, the terminal starts one at most every
 * `startEveryMinutes`, and `--no-chats` ends any it's drawn into without a
 * word. A chat is only talk: the agent gets no tools and an empty folder,
 * and is refused anything it asks to do.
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
    const outcome = await options
      .runAgent(launch, {
        prompt,
        cwd: options.cwd,
        mcpServers: [],
        signal,
        ask: () => Promise.resolve("no"),
        report: () => {},
        act: () => {},
      })
      .catch((): AgentOutcome => ({ ok: false, summary: "" }));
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

    const nowMs = now();
    const mine = chatWith(chats, critterId, nowMs);
    const launch = options.willChat ? options.launch : null;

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

    const partner = chatPartner(crib, chats, critterId, nowMs);

    if (partner !== null) {
      lastStartedMs = nowMs;
      options.chats.start(cribId, options.uid, critterId, partner).catch(note);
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
