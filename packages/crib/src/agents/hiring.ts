import { type HireAnswer, hireSettings } from "@punktown/models";

import { ownRole, type StoredBrief } from "../briefs/briefs";
import type { HireStore } from "../firestore/hireStore";
import { hireAnswerFrom, hirePrompt } from "../hires/hirePrompt";
import { type HireSide, offersFor, type StoredHire, whyNotHire } from "../hires/hires";
import type { RunningCrib } from "../runningCrib";
import type { AgentOutcome, AgentTask } from "./agentTask";
import { onlyTalk } from "./onlyTalk";

/** Everything deciding on an offer reaches outside itself, so tests can stand in for each. */
export type HiringOptions = {
  readonly cribId: string;
  /** The critter whose agent decides. */
  readonly critterId: string;
  /** Whoever runs it, whose word on who it is counts. */
  readonly uid: string;
  /** This runner, which answers only while it holds the critter. */
  readonly runnerId: string;
  /** How to start the critter's agent, or `null` when it has none, so can't agree to anything. */
  readonly launch: readonly string[] | null;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /** An empty folder the agent decides in, so there's nothing in reach to look at. */
  readonly emptyFolder: () => Promise<string>;
  readonly hires: Pick<HireStore, "answer">;
  /** Who a critter is, as it now stands. */
  readonly brief: (critterId: string) => Promise<StoredBrief | null>;
  /** Tells the person what their critter decided, or why it couldn't. */
  readonly onNote: (line: string) => void;
};

export type Hiring = {
  /** Looks at the crib as it now stands, deciding on any offer that waits for this critter. */
  readonly look: (crib: RunningCrib) => void;
  /** Stops whatever is being decided, which waits for the next time this runs. */
  readonly stop: () => Promise<void>;
};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/** What a critter says when its agent's reply was neither a yes nor a no. */
const undecided: HireAnswer = { agrees: false, why: "I couldn't make up my mind." };

/**
 * Has a critter decide who it works for and who works for it. Nobody can
 * agree for it: each offer that waits on it is put to its own agent, as who
 * its person says it is (`hirePrompt`), and what it says is final until
 * someone makes the offer again. An offer that can't stand by the time it's
 * looked at, such as one that would have two critters manage each other, is
 * turned down without troubling the agent.
 *
 * Deciding is a turn with no tools, no files and an empty folder, beside any
 * work in hand. It doesn't wait for this computer's turn to run an agent,
 * since a manager's agent making an offer is holding one until it hears.
 */
export const startHiring = (options: HiringOptions): Hiring => {
  const { cribId, critterId, uid, launch, onNote } = options;
  let crib: RunningCrib | null = null;
  let deciding: {
    readonly offerId: string;
    readonly controller: AbortController;
    readonly done: Promise<void>;
  } | null = null;
  let stopped = false;
  // Offers seen to, whatever the crib last said of them.
  const handled = new Set<string>();

  const nameOf = (id: string): string =>
    crib?.critters.find((critter) => critter.id === id)?.name ?? "a critter";

  const waiting = () => offersFor(crib?.hires ?? [], critterId);

  const askAgent = async (
    known: RunningCrib,
    hire: StoredHire,
    side: HireSide,
    command: readonly string[],
    controller: AbortController,
  ): Promise<HireAnswer> => {
    const other = side === "manager" ? hire.hired : hire.manager;
    const [own, theirs, cwd] = await Promise.all([
      options.brief(critterId),
      options.brief(other),
      options.emptyFolder(),
    ]);
    const timer = setTimeout(() => controller.abort(), hireSettings.decideWithinSeconds * 1000);

    try {
      const outcome = await options.runAgent(
        command,
        onlyTalk({
          prompt: hirePrompt(known, theirs === null ? [] : [theirs], hire, side),
          cwd,
          signal: controller.signal,
          role: ownRole(nameOf(critterId), own, uid) ?? undefined,
          thinksLittle: true,
        }),
      );

      if (!outcome.ok) {
        throw new Error(outcome.summary);
      }

      return hireAnswerFrom(outcome.said ?? "") ?? undecided;
    } finally {
      clearTimeout(timer);
    }
  };

  const decide = async (
    known: RunningCrib,
    hire: StoredHire,
    side: HireSide,
    command: readonly string[],
    controller: AbortController,
  ): Promise<void> => {
    const cannot = whyNotHire(known, hire.manager, hire.hired);
    const answer =
      cannot === null
        ? await askAgent(known, hire, side, command, controller)
        : { agrees: false, why: cannot };

    if (await options.hires.answer(cribId, hire, side, answer)) {
      const [verb, other] =
        side === "manager"
          ? [answer.agrees ? "Took on" : "Didn't take on", hire.hired]
          : [answer.agrees ? "Agreed to work for" : "Turned down working for", hire.manager];

      onNote(`${verb} ${nameOf(other)}: ${answer.why}`);
    }
  };

  const check = (): void => {
    if (deciding !== null) {
      const { offerId, controller } = deciding;

      if (!waiting().some(({ hire }) => hire.offerId === offerId)) {
        controller.abort();
      }

      return;
    }

    // Only the runner holding the critter answers for it.
    if (
      stopped ||
      launch === null ||
      crib === null ||
      crib.critters.find(({ id }) => id === critterId)?.runner !== options.runnerId
    ) {
      return;
    }

    const next = waiting().find(({ hire }) => !handled.has(hire.offerId));

    if (next === undefined) {
      return;
    }

    const { hire, side } = next;
    const controller = new AbortController();

    handled.add(hire.offerId);
    deciding = {
      offerId: hire.offerId,
      controller,
      done: decide(crib, hire, side, launch, controller)
        .catch((error: unknown) => {
          // Taken back, or this runner is stopping: there's nothing to say of it.
          if (!stopped && waiting().some((each) => each.hire.offerId === hire.offerId)) {
            onNote(`Couldn't decide about a job: ${messageOf(error)}`);
          }
        })
        .finally(() => {
          deciding = null;
          check();
        }),
    };
  };

  return {
    look: (next) => {
      crib = next;
      check();
    },
    stop: async () => {
      stopped = true;
      deciding?.controller.abort();
      await deciding?.done;
    },
  };
};
