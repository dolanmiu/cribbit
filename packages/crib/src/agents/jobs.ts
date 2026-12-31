import type { TaskSpend } from "@punktown/models";

import { isSettled, partsAwaited, partsOf } from "../runner/parts";
import { settledParts } from "../runner/partsNews";
import { cutShortReport, stoppedReport } from "../runner/reviews";
import { addSpends } from "../runner/spend";
import { strandedTasks } from "../runner/taskQueue";
import type { QueuedTask, RunningCrib } from "../runningCrib";

/** What a job's agent has done of it, each time it was taken up before now. */
type SoFar = {
  readonly spent: TaskSpend;
  /** Where each stretch of work left what it did, for the job's report. */
  readonly left: readonly string[];
};

/** What following a critter's jobs does to them, and says of them. */
export type JobActions = {
  readonly critterId: string;
  /** Puts a job back in the queue, for its parts to come in. */
  readonly wait: (job: QueuedTask) => void;
  /** Ends a task no agent is at as not finished. */
  readonly fail: (task: QueuedTask, report: string, spent: TaskSpend | null) => void;
  /** Takes back a part nobody has started. */
  readonly withdraw: (part: QueuedTask) => void;
  /** Asks for a part somebody has started to stop. */
  readonly stop: (part: QueuedTask) => void;
  readonly say: (line: string) => void;
};

const inWords = new Intl.ListFormat("en", { type: "conjunction" });

/** What the person sees as a job waits for its parts: whose work it waits for. */
const waitingLine = (job: QueuedTask, crib: RunningCrib): string => {
  const names = partsAwaited(job.id, crib).map(
    (part) => crib.critters.find(({ id }) => id === part.critterId)?.name ?? "another critter",
  );

  return names.length === 0
    ? `Its parts are in: ${job.title}`
    : `Waiting for ${inWords.format(new Set(names))}: ${job.title}`;
};

/**
 * Follows the tasks a critter's runner has taken up, and which of them its
 * agent has shared out. A job goes back in the queue while its parts are
 * done, freeing its critter and this computer's turn, and is taken up again
 * once they're in (`waitsForParts`), so its runner needs to know a job it has
 * put back from one the crib only hasn't caught up on.
 *
 * What a job has cost so far, and left behind, is kept here till it ends. A
 * runner that stops meanwhile loses only that: the parts, and how they went,
 * are the crib's, so whoever runs the critter next takes the job up again.
 */
export const createJobs = (actions: JobActions) => {
  // Each task taken up or given up on, by when it had last moved: one moved again since is news.
  const taken = new Map<string, number>();
  const putBack = new Set<string>();
  const soFar = new Map<string, SoFar>();
  // The parts the agent at each job heard the last of as it took the job up.
  const told = new Map<string, ReadonlySet<string>>();

  /** Whether `task` is one already seen to, whatever the crib still says of it. */
  const passesOver = (task: QueuedTask): boolean =>
    taken.has(task.id) &&
    !(putBack.has(task.id) && task.state === "queued" && task.updatedAtMs !== taken.get(task.id));

  /** Takes `task` up, or gives up on it, so it's not reached for again. */
  const take = (task: QueuedTask, crib: RunningCrib): void => {
    taken.set(task.id, task.updatedAtMs);
    putBack.delete(task.id);
    told.set(task.id, settledParts(task.id, crib));
  };

  const waitForParts = (job: QueuedTask, crib: RunningCrib): void => {
    putBack.add(job.id);
    actions.wait(job);
    actions.say(waitingLine(job, crib));
  };

  /** Sees to the parts of a job that's over: nothing goes on for a job nobody is doing. */
  const windUp = (jobId: string, crib: RunningCrib): void => {
    soFar.delete(jobId);
    told.delete(jobId);
    partsOf(jobId, crib)
      .filter(({ state, stop }) => state !== "done" && state !== "failed" && stop === null)
      .forEach((part) =>
        part.state === "queued" && part.session === null
          ? actions.withdraw(part)
          : actions.stop(part),
      );
  };

  return {
    passesOver,
    take,
    windUp,
    /** What the job taken up has cost before now, for its agent to count only what it adds. */
    spentOn: (jobId: string): TaskSpend | null => soFar.get(jobId)?.spent ?? null,
    /** A job's whole cost, and all it left behind, with the stretch of work that just ended. */
    withThis: (jobId: string, spent: TaskSpend, left: string | null): SoFar => {
      const before = soFar.get(jobId);

      return {
        spent: before === undefined ? spent : addSpends(before.spent, spent),
        left: [...new Set([...(before?.left ?? []), ...(left === null ? [] : [left])])],
      };
    },
    /**
     * Whether the job under way has parts its agent hasn't heard the last of,
     * as its turn ends: some still to come in, some that came in as it worked.
     * One that was stopped is news to nobody.
     */
    isShared: (jobId: string, crib: RunningCrib): boolean =>
      partsOf(jobId, crib).some(
        (part) =>
          part.stop === null && !(told.get(jobId)?.has(part.id) === true && isSettled(part, crib)),
      ),
    /** Leaves a job in the queue for its parts, keeping what it has cost so far. */
    pause: (job: QueuedTask, now: SoFar, crib: RunningCrib): void => {
      soFar.set(job.id, now);
      waitForParts(job, crib);
    },
    /**
     * Sees to the tasks an earlier run left under way. One shared out can go
     * on, since the crib has its parts; any other can't, over whatever its
     * agent left half done.
     */
    takeOver: (crib: RunningCrib): void =>
      strandedTasks(crib, actions.critterId, null)
        .filter((task) => !passesOver(task))
        .forEach((task) => {
          take(task, crib);

          if (task.stop === null && partsOf(task.id, crib).length > 0) {
            waitForParts(task, crib);
          } else {
            actions.fail(task, cutShortReport, null);
            actions.say(`Failed: ${task.title} (cut short last time)`);
            windUp(task.id, crib);
          }
        }),
    /** Ends the jobs someone stopped as they waited for their parts, when no agent is at them. */
    endStopped: (crib: RunningCrib): void =>
      crib.tasks
        .filter(
          (task) =>
            task.critterId === actions.critterId &&
            task.state === "queued" &&
            task.stop !== null &&
            !passesOver(task),
        )
        .forEach((task) => {
          take(task, crib);
          actions.fail(task, stoppedReport(undefined), soFar.get(task.id)?.spent ?? null);
          actions.say(`Stopped: ${task.title}`);
          windUp(task.id, crib);
        }),
  };
};
