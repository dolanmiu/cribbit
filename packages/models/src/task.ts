import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/** Where a task is in its life: waiting its turn, being worked, stuck on a person, or over. */
export const taskStates = ["queued", "active", "blocked", "done", "failed"] as const;

export type TaskState = (typeof taskStates)[number];

/** The states a task ends in, after which its agent has nothing more to do with it. */
export const finishedTaskStates = ["done", "failed"] as const satisfies readonly TaskState[];

/**
 * What someone made of finished work: it can stand as it is, or it goes back
 * to its critter with a follow-up saying what's left to do.
 */
export const reviewVerdicts = ["accepted", "returned"] as const;

export type ReviewVerdict = (typeof reviewVerdicts)[number];

/**
 * Someone in the crib looking finished work over. A task is reviewed once,
 * by whoever gets there first, so two players can't both send it back.
 */
export type TaskReview = {
  readonly verdict: ReviewVerdict;
  readonly by: string;
  readonly at: Timestamp;
};

/**
 * One piece of work, under `cribs/{cribId}/tasks/{taskId}`. Tasks live beside
 * the critters rather than inside them, so the whole crib's queue is one
 * listener, two players can queue work at once without rewriting a shared
 * list, and a task can wait unassigned or move to another critter.
 *
 * Tasks stored before reviews existed lack `report`, `review` and
 * `followUpOf`, and those stored before agents could queue work lack
 * `queuedBy`. Every write that changes a task fills in whichever it lacks
 * (`olderTaskDefaults`), so the rules' shape check holds for them too.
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
  /**
   * What its agent said it did, in its own words, written as the task ends,
   * so whoever looks the work over can see what it says it did. `null` until
   * then, and for work no agent did, such as the sample household's.
   */
  readonly report: string | null;
  /** Someone's verdict on the finished work; `null` until someone looks it over. */
  readonly review: TaskReview | null;
  /**
   * The task this one takes up again, when finished work was sent back, so
   * its agent hears what the earlier one did and said. `null` for new work.
   */
  readonly followUpOf: string | null;
  /**
   * The critter whose agent queued it through the crib's tools, so the
   * household can see work an agent shared out, and the agent taking it up
   * knows who asked; `null` when a person queued it.
   */
  readonly queuedBy: string | null;
};

export const taskSchema: DocumentSchema<TaskDocument> = {
  critterId: { kind: "string", maxLength: limits.id, nullable: true },
  title: { kind: "string", maxLength: limits.title },
  state: { kind: "oneOf", values: taskStates },
  order: { kind: "number", min: -1e12, max: 1e12 },
  createdBy: { kind: "string", maxLength: limits.id },
  createdAt: { kind: "timestamp" },
  updatedAt: { kind: "timestamp" },
  report: { kind: "string", maxLength: limits.report, nullable: true },
  review: {
    kind: "shape",
    nullable: true,
    fields: {
      verdict: { kind: "oneOf", values: reviewVerdicts },
      by: { kind: "string", maxLength: limits.id },
      at: { kind: "timestamp" },
    },
  },
  followUpOf: { kind: "string", maxLength: limits.id, nullable: true },
  queuedBy: { kind: "string", maxLength: limits.id, nullable: true },
};

/**
 * What a task stored before reviews, or before agents could queue work,
 * stands for in the fields those added.
 */
export const olderTaskDefaults = {
  report: null,
  review: null,
  followUpOf: null,
  queuedBy: null,
} as const satisfies Pick<TaskDocument, "report" | "review" | "followUpOf" | "queuedBy">;
