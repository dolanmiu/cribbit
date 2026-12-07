import {
  doc,
  type Firestore,
  serverTimestamp,
  setDoc,
  updateDoc,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type TaskDocument, type TaskState } from "@cribbit/models";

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
  setState(cribId: string, taskId: string, state: TaskState): Promise<void>;
};

export function createTaskWrites(db: Firestore): TaskWrites {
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
  };
}
