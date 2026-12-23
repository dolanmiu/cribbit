import { ownRole, type StoredBrief } from "../briefs/briefs";
import { answerFrom, askedOf, consultPrompt, type StoredConsult } from "../consults/consults";
import type { ConsultStore } from "../firestore/consultStore";
import type { SheetStore } from "../firestore/sheetStore";
import type { RunningCrib } from "../runningCrib";
import type { AgentOutcome, AgentTask } from "./agentTask";
import type { Errands } from "./errands";

/** Everything answering reaches outside itself, so tests can stand in for each. */
export type AnsweringOptions = {
  readonly cribId: string;
  /** The critter whose agent answers. */
  readonly critterId: string;
  /** Whoever runs it, whose word on who it is counts. */
  readonly uid: string;
  /** This runner, which answers only while it holds the critter. */
  readonly runnerId: string;
  /** How to start the critter's agent, or `null` when it has none, so can't answer. */
  readonly launch: readonly string[] | null;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /** An empty folder the agent answers from, so there's nothing in reach to look at. */
  readonly emptyFolder: () => Promise<string>;
  readonly consults: Pick<ConsultStore, "watch" | "answer">;
  /** The crib's notes, one of which is what the critter remembers. */
  readonly sheets: Pick<SheetStore, "read">;
  /** Who the critter is, as it now stands. */
  readonly brief: () => Promise<StoredBrief | null>;
  /** Has the critter see to its visitor between tools (`Errands`). */
  readonly receive: Errands["receive"];
  /** Tells the person what their agent said, or why it couldn't. */
  readonly onNote: (line: string) => void;
};

export type Answering = {
  /** Looks at the crib as it now stands, answering whoever has asked. */
  readonly look: (crib: RunningCrib) => void;
  /** Stops any answer under way, telling whoever asked, and resolves once that's done. */
  readonly stop: () => Promise<void>;
};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/**
 * Has a critter answer what others walk over to ask it, whatever runs them.
 * Its own agent answers, as who its person says it is, from what it remembers
 * and has done (`consultPrompt`), in a conversation of its own beside any work
 * it has in hand, which carries on.
 *
 * The agent gets no tools, no files and an empty folder, and is refused
 * whatever it asks to do, so an answer never holds more than the crib could
 * read already. It doesn't wait for this computer's turn to run an agent:
 * whoever asked is holding a turn until it's answered, so on a computer that
 * runs one agent at a time the two would wait for each other.
 */
export const startAnswering = (options: AnsweringOptions): Answering => {
  const { cribId, critterId, launch } = options;
  const noteProblem = (error: unknown): void =>
    options.onNote(`Couldn't answer a neighbour: ${messageOf(error)}`);
  let crib: RunningCrib | null = null;
  let consults: readonly StoredConsult[] = [];
  let answering: {
    readonly askId: string;
    readonly controller: AbortController;
    readonly done: Promise<void>;
  } | null = null;
  let stopped = false;
  // Questions seen to, whatever the crib last said of them.
  const handled = new Set<string>();

  const nameOf = (id: string): string =>
    crib?.critters.find((critter) => critter.id === id)?.name ?? "a neighbour";

  const waiting = (): StoredConsult[] => askedOf(consults, critterId, Date.now());

  const askAgent = async (
    consult: StoredConsult,
    known: RunningCrib,
    command: readonly string[],
    signal: AbortSignal,
  ): Promise<string | null> => {
    const [brief, sheets, cwd] = await Promise.all([
      options.brief(),
      options.sheets.read(cribId),
      options.emptyFolder(),
    ]);
    const outcome = await options.runAgent(command, {
      prompt: consultPrompt(known, consult, sheets),
      cwd,
      mcpServers: [],
      signal,
      ask: () => Promise.resolve("no"),
      report: () => {},
      act: () => {},
      role: ownRole(nameOf(critterId), brief, options.uid) ?? undefined,
      villageToolsOnly: true,
    });

    if (!outcome.ok) {
      throw new Error(outcome.summary);
    }

    return answerFrom(outcome.said ?? "");
  };

  const answer = async (
    consult: StoredConsult,
    known: RunningCrib,
    signal: AbortSignal,
  ): Promise<void> => {
    const said =
      launch === null
        ? null
        : await options
            .receive(signal, () => askAgent(consult, known, launch, signal))
            .catch((error: unknown) => {
              if (!signal.aborted) {
                noteProblem(error);
              }

              return null;
            });

    // Whoever asked has gone, or asked something else, so there's nobody to tell.
    if (!waiting().some(({ askId }) => askId === consult.askId)) {
      return;
    }

    await options.consults.answer(cribId, consult.from, said);

    if (said !== null) {
      options.onNote(`Told ${nameOf(consult.from)}: ${said}`);
    }
  };

  const check = (): void => {
    if (answering !== null) {
      const { askId, controller } = answering;

      if (!waiting().some((consult) => consult.askId === askId)) {
        controller.abort();
      }

      return;
    }

    // Only the runner holding the critter answers for it.
    if (stopped || crib?.critters.find(({ id }) => id === critterId)?.runner !== options.runnerId) {
      return;
    }

    const next = waiting().find(({ askId }) => !handled.has(askId));

    if (next === undefined) {
      return;
    }

    const controller = new AbortController();

    handled.add(next.askId);
    answering = {
      askId: next.askId,
      controller,
      done: answer(next, crib, controller.signal)
        .catch(noteProblem)
        .finally(() => {
          answering = null;
          check();
        }),
    };
  };

  const stopWatching = options.consults.watch(
    cribId,
    (next) => {
      consults = next;
      check();
    },
    noteProblem,
  );

  return {
    look: (next) => {
      crib = next;
      check();
    },
    stop: async () => {
      stopped = true;
      answering?.controller.abort();
      await answering?.done;
      stopWatching();
    },
  };
};
