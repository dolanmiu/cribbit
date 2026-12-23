import type { AgentErrand } from "@cribbit/models";
import { limits } from "@cribbit/models";

import type { Vec2 } from "../ground/geometry/vec2";
import { navBlockers } from "../ground/navigation/navBlockers";
import {
  type Destination,
  type Neighbour,
  type ToolPlace,
  toolPlaceAt,
  visitorPlace,
} from "../ground/places/toolPlaces";
import { deskSpot, meetingPoint, taskBoard } from "../ground/places/workYard";
import { type BuildPlan, emptyPlan } from "../ground/plan/buildPlan";
import { type Journey, journeyAt, planJourney, walkSeconds } from "../ground/walking/journey";
import { groundBlockers } from "../ground/walking/meadowGrounds";
import type { RunningCrib } from "../runningCrib";
import { type Callers, createCallers } from "./callers";
import { waitAtMost } from "./waitAtMost";

/**
 * How a critter's tools wait for it. Its body is the only way its agent can
 * act on the crib or on a plugin, so each tool goes through here: one at a
 * time, and only once the critter has walked to where the tool is used.
 */
export type ToolErrands = {
  /**
   * Has the critter use `tool`, called so in words, once it's done with any
   * before. `work` does it, sending the critter wherever it's used with
   * `goTo`, and `problemOf` says why its result is no good, if it isn't, for
   * the critter to say over its head. What the agent gets back is untouched.
   */
  readonly run: <Result>(
    tool: string,
    signal: AbortSignal,
    work: (signal: AbortSignal) => Promise<Result>,
    problemOf: (result: Result) => string | null,
  ) => Promise<Result>;
  /**
   * Walks the critter to where the tool under way is used, or to another
   * critter's desk to ask it something, settling once it's there. Fails,
   * saying why, if there's no such piece or no way to it, so the tool goes
   * unused.
   */
  readonly goTo: (to: Destination | Neighbour) => Promise<void>;
};

/** A critter's errands as its task runner keeps them, along with where its status sends it. */
export type Errands = ToolErrands & {
  /** Why a tool used at `to` can't be used now, or `null` if it can. */
  readonly whyNot: (to: Destination) => string | null;
  /** A task starts: the critter takes its card from the board and goes to its desk. */
  readonly start: () => void;
  /** Has the critter come to you with a question, once it's done with the tool in hand, and then go back. */
  readonly meanwhile: <Result>(ask: () => Promise<Result>) => Promise<Result>;
  /** Has the critter answer another at its desk, between tools, whether or not it has a task. */
  readonly receive: Callers["receive"];
  /** The task is over: a tool under way is dropped, and none is used until the next. */
  readonly stop: () => void;
};

/** Something the errands need of the crib they're run in. */
export type ErrandOptions = {
  readonly critterId: string;
  /** The crib as it now stands, or `null` before it's been read. */
  readonly crib: () => RunningCrib | null;
  /** The walls the household has built, which the critter walks round. */
  readonly plan?: () => BuildPlan;
  /** Writes the errand, for everyone's meadow to walk, settling once it's written. */
  readonly send: (errand: AgentErrand | null, workingAt: string | null) => Promise<void>;
};

/** How long a critter stays at a piece once its tool is done, in case the next is there too. */
const lingerMs = 1800;

/** How long to wait to hear an errand is written before setting off anyway, as when offline. */
const heardAtMostMs = 1000;

/** What an agent hears of a tool it uses with no task in hand, whose critter is off resting. */
const noTask = "No task is under way, so your critter isn't at work to use this.";

/** What an agent hears of a tool called off before its critter got there. */
const calledOff = "This was called off before your critter could do it.";

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

/** `problem` in one line, short enough to say over a critter's head. */
const inOneLine = (problem: string): string => {
  const line = problem.replace(/\s+/g, " ").trim();

  return line.length <= limits.problem ? line : `${line.slice(0, limits.problem - 1)}…`;
};

/** `work`, given up on the moment `signal` aborts, whether or not it notices. */
const unlessAborted = <Result>(work: Promise<Result>, signal: AbortSignal): Promise<Result> => {
  return new Promise((resolve, reject) => {
    const giveUp = (): void => reject(new Error(calledOff));

    signal.addEventListener("abort", giveUp, { once: true });
    work.then(resolve, reject).finally(() => signal.removeEventListener("abort", giveUp));
  });
};

/**
 * Keeps a critter's errands for its runner. It works out where the critter is
 * from the walks it has sent it on, so a new errand sets off from wherever it
 * has got to, even halfway home, and the wait is as long as the walk.
 *
 * A tool's result goes straight back to its agent. The critter stays by the
 * piece a moment, since an agent often uses another tool there next, and then
 * heads back to its desk, where it is while its agent thinks. If the tool
 * didn't work it says why over its head, until its next.
 */
export const createErrands = ({
  critterId,
  crib,
  plan = () => emptyPlan,
  send,
}: ErrandOptions): Errands => {
  const callers = createCallers();
  let task: AbortController | null = null;
  let queue: Promise<void> = Promise.resolve();
  let walk: { readonly journey: Journey; readonly setOffMs: number } | null = null;
  /** Where it's standing to use a tool, or still standing after one; `null` at its desk. */
  let at: ToolPlace | null = null;
  let call: {
    readonly tool: string;
    readonly signal: AbortSignal;
    readonly putDown: () => void;
    walked: boolean;
  } | null = null;
  let shown: AgentErrand | null = null;
  let leaving: ReturnType<typeof setTimeout> | undefined;

  const here = (): Vec2 =>
    walk === null
      ? taskBoard.stand
      : journeyAt(walk.journey, (Date.now() - walk.setOffMs) / 1000).at;

  /** Sets off for `spot` from wherever it is, giving how many seconds that takes. */
  const walkTo = (spot: Vec2, facing = 0): number => {
    const known = crib();
    const blockers = [
      ...navBlockers(plan()),
      ...groundBlockers(known?.critters.length ?? 0, known?.furniture ?? []),
    ];
    const target = { spot, facing, linger: 0, pose: "desk" } as const;
    const journey = planJourney(blockers, here(), [target], 0);

    walk = { journey, setOffMs: Date.now() };

    return walkSeconds(journey);
  };

  const goToDesk = (): void => {
    const slot = crib()?.critters.findIndex(({ id }) => id === critterId) ?? 0;

    clearTimeout(leaving);
    at = null;
    walkTo(deskSpot(Math.max(0, slot)));
  };

  const show = (errand: AgentErrand | null, workingAt: string | null): Promise<void> => {
    shown = errand;

    return send(errand, workingAt);
  };

  /** Where the tool at `to` is used from here, or why it can't be. */
  const placeAt = (to: Destination | Neighbour): ToolPlace | string => {
    const known = crib();
    const household = known?.critters ?? [];
    const taken = household.flatMap(({ id, errand }) =>
      id === critterId || errand === null || errand.over ? [] : [errand.spot],
    );

    if ("critterId" in to) {
      const slot = household.findIndex(({ id }) => id === to.critterId);
      const desks = household.flatMap(({ id }, other) =>
        id === critterId || other === slot ? [] : [deskSpot(other)],
      );

      return slot === -1
        ? "That critter has left the crib."
        : visitorPlace(to.critterId, slot, [...taken, ...desks]);
    }

    return toolPlaceAt(to, here(), known?.furniture ?? [], plan(), taken);
  };

  /** What the household reads it's doing: the tool in hand, or who it's asking. */
  const saying = (tool: string, visiting: string | null): string => {
    const name = crib()?.critters.find(({ id }) => id === visiting)?.name;

    return name === undefined ? tool : `Asking ${name}`;
  };

  const inTurn = <Result>(work: () => Promise<Result>): Promise<Result> => {
    const turn = queue.then(work);

    queue = turn.then(
      () => {},
      () => {},
    );

    return turn;
  };

  /** Heads back to its desk, saying what went wrong with `tool` if anything did. */
  const headBack = (tool: string, problem: string | null): void => {
    const spot = here();

    goToDesk();
    void show(
      problem === null
        ? null
        : { tool, yard: null, spot, facing: 0, seconds: 0, over: true, problem },
      null,
    );
  };

  /** What the critter does once a tool is done: say what went wrong, if anything did, and head back. */
  const finish = (tool: string, walked: boolean, problem: string | null): void => {
    if (!walked) {
      if (problem !== null || shown?.over === true) {
        headBack(tool, problem);
      }

      return;
    }

    if (problem !== null && shown !== null) {
      void show({ ...shown, seconds: 0, problem }, at?.furnitureId ?? null);
    }

    leaving = setTimeout(() => headBack(tool, problem), lingerMs);
  };

  return {
    whyNot: (to) => {
      const place = placeAt(to);

      return typeof place === "string" ? place : null;
    },

    start: () => {
      task = new AbortController();
      walk = null;
      shown = null;
      goToDesk();
    },

    meanwhile: (ask) =>
      inTurn(async () => {
        await callers.gone();
        clearTimeout(leaving);
        at = null;
        shown = null;
        walkTo(meetingPoint);

        try {
          return await ask();
        } finally {
          goToDesk();
        }
      }),

    receive: callers.receive,

    stop: () => {
      clearTimeout(leaving);
      task?.abort();
      task = null;
      at = null;
      shown = null;
    },

    run: (tool, signal, work, problemOf) =>
      inTurn(async () => {
        await callers.gone();

        const during = task;

        if (during === null) {
          throw new Error(noTask);
        }

        if (signal.aborted) {
          throw new Error(calledOff);
        }

        const stopping = new AbortController();
        const stop = (): void => stopping.abort();
        const putDown = callers.takeUp();
        const mine = {
          tool: tool.slice(0, limits.tool),
          signal: stopping.signal,
          putDown,
          walked: false,
        };
        let problem: string | null = null;

        signal.addEventListener("abort", stop, { once: true });
        during.signal.addEventListener("abort", stop, { once: true });
        call = mine;

        try {
          const result = await unlessAborted(work(stopping.signal), stopping.signal);

          problem = problemOf(result);

          return result;
        } catch (error) {
          problem = stopping.signal.aborted ? null : messageOf(error);
          throw error;
        } finally {
          signal.removeEventListener("abort", stop);
          during.signal.removeEventListener("abort", stop);
          call = null;
          putDown();

          if (task === during) {
            finish(mine.tool, mine.walked, problem === null ? null : inOneLine(problem));
          }
        }
      }),

    goTo: async (to) => {
      const mine = call;
      const place = placeAt(to);

      if (typeof place === "string") {
        throw new Error(place);
      }

      // Nothing is under way to walk for, as when its call was given up on.
      if (mine === null || mine.signal.aborted) {
        throw new Error(calledOff);
      }

      // Out asking somebody something, it can still be asked something itself.
      if (place.visiting !== null) {
        mine.putDown();
      }

      const isThere =
        at?.furnitureId === place.furnitureId &&
        at.yard === place.yard &&
        at.visiting === place.visiting;
      const { spot, facing, yard, furnitureId, visiting } = isThere && at !== null ? at : place;

      if (isThere && mine.walked) {
        return;
      }

      clearTimeout(leaving);
      mine.walked = true;
      at = { spot, facing, yard, furnitureId, visiting };

      const seconds = isThere ? 0 : walkTo(spot, facing);
      const written = show(
        {
          tool: saying(mine.tool, visiting),
          yard,
          spot,
          facing,
          seconds,
          over: false,
          problem: null,
        },
        furnitureId,
      );

      if (seconds === 0) {
        return;
      }

      // Everyone's meadow sets off as it hears of the errand, so the wait starts then too.
      await waitAtMost(written, heardAtMostMs, mine.signal);
      walk = walk === null ? null : { ...walk, setOffMs: Date.now() };
      await waitAtMost(new Promise<never>(() => {}), seconds * 1000, mine.signal);

      if (mine.signal.aborted) {
        throw new Error(calledOff);
      }
    },
  };
};
