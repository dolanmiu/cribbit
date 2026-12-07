import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** Where a task is in its life: waiting its turn, being worked, stuck on a person, or over. */
export const taskStates = ["queued", "active", "blocked", "done", "failed"] as const;

export type TaskState = (typeof taskStates)[number];

/**
 * One piece of work, under `cribs/{cribId}/tasks/{taskId}`. Tasks live beside
 * the critters rather than inside them, so the whole crib's queue is one
 * listener, two players can queue work at once without rewriting a shared
 * list, and a task can wait unassigned or move to another critter.
 */
export type TaskDocument = {
  /** The critter doing it, or `null` while it waits for someone free. */
  readonly critterId: string | null;
  readonly title: string;
  readonly state: TaskState;
  /**
   * Where it sits in the queue. Fractional, so a task dropped between two
   * others takes a number between theirs without renumbering the rest.
   */
  readonly order: number;
  readonly createdBy: string;
  readonly createdAt: Timestamp;
  readonly updatedAt: Timestamp;
};

export const taskSchema: DocumentSchema<TaskDocument> = {
  critterId: { kind: "string", maxLength: limits.id, nullable: true },
  title: { kind: "string", maxLength: limits.title },
  state: { kind: "oneOf", values: taskStates },
  order: { kind: "number", min: -1e12, max: 1e12 },
  createdBy: { kind: "string", maxLength: limits.id },
  createdAt: { kind: "timestamp" },
  updatedAt: { kind: "timestamp" },
};
