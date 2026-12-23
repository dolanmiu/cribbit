import { limits, runnerSettings, scheduleSettings } from "@cribbit/models";

import type { ScheduleStore } from "../firestore/scheduleStore";
import { cutTo } from "../runner/reviews";
import { nextOrder } from "../runner/taskQueue";
import type { RunningCrib } from "../runningCrib";
import { schedulePrompt, type WorkedOut, workedOutFrom } from "../schedules/schedulePrompt";
import { type DueShift, shiftsDue, type StoredSchedule } from "../schedules/schedules";
import type { AgentOutcome, AgentTask } from "./agentTask";

/** Everything keeping a schedule reaches outside itself, so tests can stand in for each. */
export type SchedulingOptions = {
  readonly cribId: string;
  /** The critter whose schedule is kept. */
  readonly critterId: string;
  /** Whoever runs it, whose word on when it works counts. */
  readonly uid: string;
  /** This runner, which keeps the schedule only while it holds the critter. */
  readonly runnerId: string;
  /** How to start the critter's agent, or `null` when it has none, so can't work. */
  readonly launch: readonly string[] | null;
  readonly runAgent: (launch: readonly string[], task: AgentTask) => Promise<AgentOutcome>;
  /** An empty folder the agent works a schedule out in, so there's nothing in reach to look at. */
  readonly emptyFolder: () => Promise<string>;
  readonly schedules: ScheduleStore;
  /** Tells the person what became of their schedule. */
  readonly onNote: (line: string) => void;
};

export type Scheduling = {
  /** Looks at the crib as it now stands, starting any shift whose time has come. */
  readonly look: (crib: RunningCrib) => void;
  /** Stops whatever is being worked out, which waits for the next time this runs. */
  readonly stop: () => Promise<void>;
};

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

const noAgent = "There's no agent on its computer to work it out. Start one there, then ask again.";

/**
 * Keeps a critter to its schedule, whatever runs it. When someone says when it
 * should work, its own agent turns that into shifts (`schedulePrompt`), and as
 * each shift's time comes, its task goes in the critter's queue like any
 * other, so the critter walks to its workstation and does it in turn. A shift
 * missed while its computer was off starts, once, as soon as it's back.
 *
 * It follows only its own person's schedule, and only while this runner holds
 * the critter. Working one out is a turn of the agent with no tools, no files
 * and an empty folder, beside any work in hand; it doesn't wait for this
 * computer's turn to run an agent, since someone is at the card to see it.
 */
export const startScheduling = (options: SchedulingOptions): Scheduling => {
  const { cribId, critterId, uid, launch, schedules, onNote } = options;
  let crib: RunningCrib | null = null;
  let schedule: StoredSchedule | null = null;
  let workingOut: {
    readonly askId: string;
    readonly controller: AbortController;
    readonly done: Promise<void>;
  } | null = null;
  let stopped = false;
  // Starts on their way into the crib, and what has been said of any that didn't get there.
  const starting = new Set<string>();
  const said = new Set<string>();
  // Asks seen to, whatever the crib last said of them.
  const handled = new Set<string>();

  const noteOnce = (line: string): void => {
    if (!said.has(line)) {
      said.add(line);
      onNote(line);
    }
  };

  /** What the critter's agent makes of `text`, given only so long to think. */
  const askAgent = async (
    now: StoredSchedule,
    text: string,
    nowMs: number,
    command: readonly string[],
    controller: AbortController,
  ): Promise<WorkedOut> => {
    const name = crib?.critters.find(({ id }) => id === critterId)?.name ?? "a critter";
    const cwd = await options.emptyFolder();
    let late = false;
    const timer = setTimeout(() => {
      late = true;
      controller.abort();
    }, scheduleSettings.workOutWithinSeconds * 1000);

    try {
      const outcome = await options.runAgent(command, {
        prompt: schedulePrompt(name, now, text, nowMs),
        cwd,
        mcpServers: [],
        signal: controller.signal,
        ask: () => Promise.resolve("no"),
        report: () => {},
        act: () => {},
        villageToolsOnly: true,
      });

      return outcome.ok
        ? workedOutFrom(outcome.said ?? "")
        : { kind: "problem", problem: late ? "Its agent took too long over it." : outcome.summary };
    } finally {
      clearTimeout(timer);
    }
  };

  const workOut = async (
    now: StoredSchedule,
    ask: NonNullable<StoredSchedule["ask"]>,
    controller: AbortController,
  ): Promise<void> => {
    // Shifts count from the time their agent was told, so one due while it was thinking isn't missed.
    const nowMs = Date.now();
    const made: WorkedOut =
      launch === null
        ? { kind: "problem", problem: noAgent }
        : await askAgent(now, ask.text, nowMs, launch, controller).catch((error: unknown) => ({
            kind: "problem",
            problem: messageOf(error),
          }));

    // It was cut short by this runner stopping, or by whoever asked thinking again.
    if (stopped || schedule?.ask?.id !== ask.id) {
      return;
    }

    if (made.kind === "problem") {
      await schedules.change(cribId, uid, critterId, {
        kind: "fail",
        askId: ask.id,
        problem: cutTo(made.problem, limits.problem),
      });
      onNote(`Couldn't set its schedule: ${made.problem}`);
      return;
    }

    await schedules.change(cribId, uid, critterId, {
      kind: "settle",
      askId: ask.id,
      was: now.shifts,
      shifts: made.shifts,
      nowMs,
      newId: () => crypto.randomUUID(),
    });
    onNote("Set its schedule");
  };

  const seeToAsk = (now: StoredSchedule | null): void => {
    const ask = now?.ask ?? null;

    if (workingOut !== null) {
      if (ask?.id !== workingOut.askId) {
        workingOut.controller.abort();
      }

      return;
    }

    if (now === null || ask === null || ask.problem !== null || handled.has(ask.id)) {
      return;
    }

    const controller = new AbortController();

    handled.add(ask.id);
    workingOut = {
      askId: ask.id,
      controller,
      done: workOut(now, ask, controller)
        .catch((error: unknown) => onNote(`Couldn't set its schedule: ${messageOf(error)}`))
        .finally(() => {
          workingOut = null;
          check();
        }),
    };
  };

  const startShift = ({ shift, atMs }: DueShift, order: number): void => {
    const key = `${shift.id} ${atMs}`;

    if (starting.has(key)) {
      return;
    }

    starting.add(key);
    schedules
      .start(
        cribId,
        uid,
        { kind: "start", shiftId: shift.id, atMs },
        {
          id: crypto.randomUUID(),
          critterId,
          title: shift.task,
          order,
          createdBy: uid,
        },
      )
      .then((started) => {
        if (started) {
          onNote(`Time for its shift: ${shift.task}`);
        }
      })
      // It's tried again at the next look, once whatever stopped it may have passed.
      .catch((error: unknown) => noteOnce(`Couldn't start its shift: ${messageOf(error)}`))
      .finally(() => starting.delete(key));
  };

  const check = (): void => {
    const known = crib;

    // Only the runner holding the critter keeps its schedule.
    if (
      stopped ||
      known === null ||
      known.critters.find(({ id }) => id === critterId)?.runner !== options.runnerId
    ) {
      return;
    }

    seeToAsk(schedule);

    // A critter with no agent would only gather work nothing does.
    if (schedule !== null && launch !== null) {
      const order = nextOrder(known, critterId);

      shiftsDue(schedule, known.tasks, Date.now()).forEach((due, index) =>
        startShift(due, order + index),
      );
    }
  };

  const stopWatching = schedules.watch(
    cribId,
    (next) => {
      schedule =
        next.find((each) => each.critterId === critterId && each.writtenBy === uid) ?? null;
      check();
    },
    (error) => onNote(`Couldn't read its schedule: ${messageOf(error)}`),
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
      workingOut?.controller.abort();
      await workingOut?.done;
      stopWatching();
    },
  };
};
