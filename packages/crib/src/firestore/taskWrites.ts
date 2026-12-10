import {
  doc,
  type Firestore,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { acornSettings, cribChildPath, type TaskDocument, type TaskState } from "@cribbit/models";

import { purseChange, purseOf, purseRef } from "./purse";

/** A task about to join a critter's queue. */
export type NewTask = {
  readonly id: string;
  readonly critterId: string;
  readonly title: string;
  readonly order: number;
  readonly createdBy: string;
};

/**
 * Writing the crib's task queue. Anyone in the crib may queue work or move a
 * task on, so these need no lease; the runner running a critter moves its
 * tasks along as its agent works through them.
 */
export type TaskWrites = {
  queue(cribId: string, task: NewTask): Promise<void>;
  /** Moves a task along, short of done, which `finish` alone does. */
  setState(cribId: string, taskId: string, state: Exclude<TaskState, "done">): Promise<void>;
  /**
   * Ends a task as done and earns the crib its acorns in the same write, as
   * the person `uid`, whose agent did the work. Finished work is what
   * furnishes a crib, so nothing marks a task done without paying for it; a
   * task already done stays as it was and earns nothing more.
   */
  finish(cribId: string, taskId: string, uid: string): Promise<void>;
  /**
   * Takes a task back out of its queue, but only while it still waits: once
   * an agent has started on it, the work is under way in someone's checkout
   * and the task stays to say how it went.
   */
  withdraw(cribId: string, taskId: string): Promise<void>;
};

export const createTaskWrites = (db: Firestore): TaskWrites => {
  const taskRef = (cribId: string, taskId: string) =>
    doc(db, cribChildPath(cribId, "tasks", taskId));

  return {
    queue: (cribId, { id, ...task }) => {
      const now = serverTimestamp();
      const queued: WithFieldValue<TaskDocument> = {
        ...task,
        state: "queued",
        createdAt: now,
        updatedAt: now,
      };

      return setDoc(taskRef(cribId, id), queued);
    },
    setState: (cribId, taskId, state) =>
      updateDoc(taskRef(cribId, taskId), { state, updatedAt: serverTimestamp() }),
    finish: (cribId, taskId, uid) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const [task, purse] = await Promise.all([
          transaction.get(ref),
          transaction.get(purseRef(db, cribId)),
        ]);

        if ((task.data() as TaskDocument | undefined)?.state === "done") {
          return;
        }

        transaction.update(ref, { state: "done", updatedAt: serverTimestamp() });
        transaction.set(
          purseRef(db, cribId),
          purseChange(purseOf(purse), acornSettings.perTask, "earned", taskId, uid),
          { merge: true },
        );
      }),
    withdraw: (cribId, taskId) =>
      runTransaction(db, async (transaction) => {
        const ref = taskRef(cribId, taskId);
        const task = (await transaction.get(ref)).data() as TaskDocument | undefined;

        if (task?.state === "queued") {
          transaction.delete(ref);
        }
      }),
  };
};
