import {
  collection,
  doc,
  type Firestore,
  onSnapshot,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  runTransaction,
  serverTimestamp,
  type WithFieldValue,
} from "firebase/firestore";

import { cribChildPath, type ScheduleDocument } from "@punktown/models";

import {
  changeSchedule,
  type ScheduleAnswer,
  type ScheduleChange,
  type ScheduleContents,
  type ScheduleEdit,
  type ScheduleStart,
} from "../schedules/changeSchedule";
import type { StoredSchedule } from "../schedules/schedules";
import { type NewTask, queuedTask } from "./queuedTask";

/** When every critter somebody has given a schedule works, each its earliest shift first. */
export const schedulesOf = (docs: readonly QueryDocumentSnapshot[]): StoredSchedule[] =>
  docs.map((each) => {
    const { shifts, ask, timeZone, writtenBy } = each.data() as ScheduleDocument;

    return {
      critterId: each.id,
      shifts: Object.entries(shifts)
        .map(([id, shift]) => ({ ...shift, id }))
        .sort((a, b) => a.times[0] - b.times[0] || a.task.localeCompare(b.task)),
      ask,
      timeZone,
      writtenBy,
    };
  });

/** Reading and changing when each critter in a crib works. */
export type ScheduleStore = {
  /** Follows every critter's, reporting them now and whenever they change. Returns a stop. */
  watch(
    cribId: string,
    onChange: (schedules: readonly StoredSchedule[]) => void,
    onError: (error: Error) => void,
  ): () => void;
  /**
   * Changes a critter's schedule, as `uid`, and says whether there was
   * anything to change. One somebody else wrote is started afresh, since a
   * runner only ever keeps its own person's.
   */
  change(
    cribId: string,
    uid: string,
    critterId: string,
    change: ScheduleEdit | ScheduleAnswer,
  ): Promise<boolean>;
  /**
   * Queues a shift's task and marks that start seen to, in one write, so it's
   * queued once whichever runners try, and says whether it was this one.
   */
  start(cribId: string, uid: string, start: ScheduleStart, task: NewTask): Promise<boolean>;
};

const emptySchedule: ScheduleContents = { shifts: {}, ask: null, timeZone: "UTC" };

/** Critters' schedules, over Firestore, for the web app that shows them and the runners that keep them. */
export const createScheduleStore = (db: Firestore): ScheduleStore => {
  const changeIn = (
    cribId: string,
    uid: string,
    critterId: string,
    change: ScheduleChange,
    task: NewTask | null,
  ): Promise<boolean> =>
    runTransaction(db, async (transaction) => {
      const ref = doc(db, cribChildPath(cribId, "schedules", critterId));
      const stored = (await transaction.get(ref)).data() as ScheduleDocument | undefined;
      const changed = changeSchedule(stored?.writtenBy === uid ? stored : emptySchedule, change);

      if (changed === null) {
        return false;
      }

      const { shifts, ask, timeZone } = changed;
      const written: WithFieldValue<ScheduleDocument> = {
        shifts,
        ask,
        timeZone,
        writtenBy: uid,
        writtenAt: serverTimestamp(),
      };

      transaction.set(ref, written);

      if (task !== null) {
        transaction.set(doc(db, cribChildPath(cribId, "tasks", task.id)), queuedTask(task));
      }

      return true;
    });

  return {
    watch(cribId, onChange, onError) {
      return onSnapshot(
        collection(db, cribChildPath(cribId, "schedules")),
        (snapshot: QuerySnapshot) => onChange(schedulesOf(snapshot.docs)),
        onError,
      );
    },
    change: (cribId, uid, critterId, change) => changeIn(cribId, uid, critterId, change, null),
    start: (cribId, uid, start, task) => changeIn(cribId, uid, task.critterId, start, task),
  };
};
