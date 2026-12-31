import { olderTaskDefaults } from "@punktown/models";

import type { QueuedTask } from "../runningCrib";

/** A task waiting in Pip's queue, unless `more` says otherwise. */
export const task = (id: string, more: Partial<QueuedTask> = {}): QueuedTask => ({
  id,
  critterId: "pip",
  title: `Task ${id}`,
  state: "queued",
  order: 0,
  updatedAtMs: 0,
  ...olderTaskDefaults,
  ...more,
});

/** Work its agent has finished and said so. */
export const finished = (id: string, more: Partial<QueuedTask> = {}): QueuedTask =>
  task(id, { state: "done", report: "Done it.", ...more });

/** A part Pip's agent shared out of the job `job`, for Bramble. */
export const part = (id: string, more: Partial<QueuedTask> = {}): QueuedTask =>
  task(id, { critterId: "bramble", queuedBy: "pip", partOf: "job", ...more });
