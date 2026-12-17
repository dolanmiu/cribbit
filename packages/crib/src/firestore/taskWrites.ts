import {
  doc,
  type Firestore,
  runTransaction,
  serverTimestamp,
  setDoc,
  type WithFieldValue,
} from "firebase/firestore";

import {
  acornSettings,
  cribChildPath,
  finishedTaskStates,
  limits,
  olderTaskDefaults,
  type TaskDocument,
  type TaskSession,
  type TaskSpend,
  type TaskState,
} from "@cribbit/models";

import { lackedByOlderTask } from "./olderTask";
import { purseChange, purseOf, purseRef } from "./purse";
import { talliesOf, talliesRef, tallyChange } from "./tallies";
import { reviewTask, type TaskReviewing } from "./taskReview";

export type { TaskReviewing } from "./taskReview";

/** A task about to join a critter's queue. */
export type NewTask = {
  readonly id: string;
  readonly critterId: string;
  readonly title: string;
  readonly order: number;
  readonly createdBy: string;
  /** The critter whose agent queued it through the crib's tools; left out when a person does. */
  readonly queuedBy?: string;
  /** Tasks it waits for, by id, when it's one step of a job that needs others' work first. */
  readonly after?: readonly string[];
  /** The agent it asks for by name, such as `codex`; left out or `null` to leave it to the checkout. */
  readonly agent?: string | null;
  /** Whether it's a question to look into, changing nothing; left out for a change. */
  readonly scout?: boolean;
  /** Whether its work is delivered as a pull request; left out to leave it where it's done. */
  readonly pullRequest?: boolean;
};

/** How a task ended, as its runner writes it. */
export type TaskEnding = {
  readonly state: "done" | "failed";
  /** What its agent said it did, or why it stopped; `null` for work no agent did. */
  readonly report: string | null;
  /** The person whose agent did the work, who earns the crib its acorns for it. */
  readonly uid: string;
  /** What its agent's work cost, where its runner could tell; left out for none. */
  readonly spent?: TaskSpend | null;
};

/** Something someone tells the agent of work under way, as the signed-in person. */
export type TaskTelling = {
  readonly text: string;
  readonly uid: string;
};

/** Whether work is in its agent's hands, when it can be told something or stopped. */
const isUnderWay = (state: TaskState | undefined): boolean =>
  state === "active" || state === "blocked";

/** Whether work has ended, done or not, when what it changed can be taken back. */
const isFinished = (state: TaskState | undefined): boolean =>
  state !== undefined && (finishedTaskStates as readonly TaskState[]).includes(state);

/**
 * Writing the crib's task queue. Anyone in the crib may queue work or move a
 * task on, so these need no lease; the runner running a critter moves its
 * tasks along as its agent works through them.
 */
export type TaskWrites = {
  queue(cribId: string, task: NewTask): Promise<void>;
  /** Moves a task along, short of its end, which `end` alone writes. */
  setState(cribId: string, taskId: string, state: "queued" | "active" | "blocked"): Promise<void>;
  /**
   * Ends a task with what its agent said it did. Work done earns the crib its
   * acorns in the same write, as the person whose agent did it: finished
   * work is what furnishes a crib, so nothing marks a task done without
   * paying for it. A task already over stays as it was and earns nothing more.
   */
  end(cribId: string, taskId: string, ending: TaskEnding): Promise<void>;
  /**
   * Looks finished work over, once: whoever gets there first decides, and
   * says whether it was this review that landed. Work sent back gets its
   * follow-up in the same transaction, for the same critter, so it is never
   * sent back without one, or followed up twice. Accepting a pull request's
   * work, in a crib that merges accepted work, asks for it to be merged.
   */
  review(cribId: string, taskId: string, reviewing: TaskReviewing): Promise<boolean>;
  /**
   * Takes a task back out of its queue, but only while it still waits: once
   * an agent has started on it, the work is under way in someone's checkout
   * and the task stays to say how it went.
   */
  withdraw(cribId: string, taskId: string): Promise<void>;
  /**
   * Leaves a message for the agent of work under way, for its runner to
   * hand over, and says whether it was left. One waits at a time, so a
   * message isn't left while another waits, or once the work is over.
   */
  tell(cribId: string, taskId: string, telling: TaskTelling): Promise<boolean>;
  /**
   * Keeps the conversation the agent of work under way opened, once, so
   * another try at the work can pick it up where this one left off.
   */
  keepSession(cribId: string, taskId: string, session: TaskSession): Promise<void>;
  /**
   * Clears the message its runner just handed over, unless another has
   * taken its place, so only a message the agent heard is cleared.
   */
  heard(cribId: string, taskId: string, messageId: string): Promise<void>;
  /** Asks for work under way to stop, as `uid`, unless it's over or someone already did. */
  askToStop(cribId: string, taskId: string, uid: string): Promise<void>;
  /**
   * Asks for finished work's changes to be taken back, as `uid`, unless an
   * earlier ask still waits for its runner.
   */
  askToUndo(cribId: string, taskId: string, uid: string): Promise<void>;
  /** Says what came of the ask to undo some work, once, as its runner. */
  answerUndo(cribId: string, taskId: string, said: string): Promise<void>;
  /** Says what came of the ask to merge accepted work's pull request, once, as its runner. */
  answerMerge(cribId: string, taskId: string, said: string): Promise<void>;
};

const isOver = (state: TaskState | undefined): boolean => state === "done" || state === "failed";

export const createTaskWrites = (db: Firestore): TaskWrites => {
  const taskRef = (cribId: string, taskId: string) =>
    doc(db, cribChildPath(cribId, "tasks", taskId));
  // Says once what came of an ask its runner took up, keeping who asked and when.
  const answer = (cribId: string, taskId: string, ask: "undo" | "merge", said: string) =>
    runTransaction(db, async (transaction) => {
      const ref = taskRef(cribId, taskId);
      const stored = (await transaction.get(ref)).data() as Partial<TaskDocument> | undefined;
      const asked = stored?.[ask] ?? null;

      if (stored !== undefined && asked !== null && asked.said === null) {
        transaction.update(ref, {
          ...lackedByOlderTask(stored),
          [ask]: { ...asked, said: said.slice(0, limits.report) },
          updatedAt: serverTimestamp(),
        });
      }
    });

  return {
    queue: (cribId, { id, agent = null, scout = false, pullRequest = false, ...task }) => {
      const now = serverTimestamp();
      const queued: WithFieldValue<TaskDocument> = {
        ...olderTaskDefaults,
        ...task,
        agent,
        scout,
        pullRequest,
        state: "queued",
        createdAt: now,
        updatedAt: now,
      };

      return setDoc(taskRef(cribId, id), queued);
    },
    setState: (cribId, taskId, state) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const task = await transaction.get(ref);

        if (task.exists()) {
          transaction.update(ref, {
            state,
            updatedAt: serverTimestamp(),
            ...lackedByOlderTask(task.data()),
          });
        }
      }),
    end: (cribId, taskId, { state, report, uid, spent = null }) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const [task, purse, tallies] = await Promise.all([
          transaction.get(ref),
          transaction.get(purseRef(db, cribId)),
          transaction.get(talliesRef(db, cribId)),
        ]);
        const stored = task.data() as Partial<TaskDocument> | undefined;

        if (stored === undefined || isOver(stored.state)) {
          return;
        }

        transaction.update(ref, {
          ...lackedByOlderTask(stored),
          state,
          report,
          spent,
          updatedAt: serverTimestamp(),
        });

        if (state === "done") {
          transaction.set(
            purseRef(db, cribId),
            purseChange(purseOf(purse), acornSettings.perTask, "earned", taskId, uid),
            { merge: true },
          );
          transaction.set(
            talliesRef(db, cribId),
            tallyChange(talliesOf(tallies), "done", taskId, uid),
            { merge: true },
          );
        }
      }),
    review: reviewTask(db),
    withdraw: (cribId, taskId) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const task = (await transaction.get(ref)).data() as TaskDocument | undefined;

        if (task?.state === "queued") {
          transaction.delete(ref);
        }
      }),
    tell: (cribId, taskId, { text, uid }) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const stored = (await transaction.get(ref)).data() as Partial<TaskDocument> | undefined;

        if (
          stored === undefined ||
          !isUnderWay(stored.state) ||
          (stored.message ?? null) !== null
        ) {
          return false;
        }

        const now = serverTimestamp();

        transaction.update(ref, {
          ...lackedByOlderTask(stored),
          message: { id: crypto.randomUUID(), text, by: uid, at: now },
          updatedAt: now,
        });

        return true;
      }),
    heard: (cribId, taskId, messageId) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const stored = (await transaction.get(ref)).data() as Partial<TaskDocument> | undefined;

        if (stored?.message != null && stored.message.id === messageId) {
          transaction.update(ref, {
            ...lackedByOlderTask(stored),
            message: null,
            updatedAt: serverTimestamp(),
          });
        }
      }),
    keepSession: (cribId, taskId, session) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const stored = (await transaction.get(ref)).data() as Partial<TaskDocument> | undefined;

        if (stored !== undefined && isUnderWay(stored.state) && (stored.session ?? null) === null) {
          transaction.update(ref, {
            ...lackedByOlderTask(stored),
            session,
            updatedAt: serverTimestamp(),
          });
        }
      }),
    askToStop: (cribId, taskId, uid) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const stored = (await transaction.get(ref)).data() as Partial<TaskDocument> | undefined;

        if (stored !== undefined && isUnderWay(stored.state) && (stored.stop ?? null) === null) {
          const now = serverTimestamp();

          transaction.update(ref, {
            ...lackedByOlderTask(stored),
            stop: { by: uid, at: now },
            updatedAt: now,
          });
        }
      }),
    askToUndo: (cribId, taskId, uid) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const stored = (await transaction.get(ref)).data() as Partial<TaskDocument> | undefined;
        const asked = stored?.undo ?? null;

        if (
          stored !== undefined &&
          isFinished(stored.state) &&
          (stored.report ?? null) !== null &&
          (asked === null || asked.said !== null)
        ) {
          const now = serverTimestamp();

          transaction.update(ref, {
            ...lackedByOlderTask(stored),
            undo: { by: uid, at: now, said: null },
            updatedAt: now,
          });
        }
      }),
    answerUndo: (cribId, taskId, said) => answer(cribId, taskId, "undo", said),
    answerMerge: (cribId, taskId, said) => answer(cribId, taskId, "merge", said),
  };
};
