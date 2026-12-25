import { delegationSettings } from "./delegation";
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
 * Something someone in the crib told a task's agent while it worked, to
 * change its course without stopping it, such as "use the v2 API instead".
 */
export type TaskMessage = {
  /** Tells one message from the next, so its runner hands each over once. */
  readonly id: string;
  readonly text: string;
  readonly by: string;
  readonly at: Timestamp;
};

/** Someone in the crib asking for work under way to stop. */
export type TaskStop = {
  readonly by: string;
  readonly at: Timestamp;
};

/**
 * Someone in the crib asking for a finished task's changes to be taken back,
 * and what came of it. Only the computer that did the work can, so its runner
 * answers, saying what it put back and what it left.
 */
export type TaskUndo = {
  readonly by: string;
  readonly at: Timestamp;
  /** What its runner said came of it; `null` until it has tried. */
  readonly said: string | null;
};

/**
 * Someone accepting work delivered as a pull request, in a crib that merges
 * accepted work, and what came of merging it. Only the computer that opened
 * the pull request has `gh` signed in for it, so its runner merges it and
 * answers, saying whether it landed or why not.
 */
export type TaskMerge = {
  readonly by: string;
  readonly at: Timestamp;
  /** What its runner said came of it; `null` until it has tried. */
  readonly said: string | null;
};

/** What an agent says some work cost, in a currency (an ISO 4217 code) or its own units, such as credits. */
export type SpendCost = {
  readonly amount: number;
  readonly currency: string;
};

/**
 * What a task's work cost, so a household can see which work is expensive.
 * Agents spend time, and tokens and money where they say so over ACP; each
 * try at some work is a task of its own, counted once.
 */
export type TaskSpend = {
  /** How long its agent worked, from starting to ending, in whole seconds. */
  readonly seconds: number;
  /** Tokens its agent's model used across its turns, or `null` where the agent doesn't say. */
  readonly tokens: number | null;
  /** What the agent says the work cost, or `null` where it doesn't say. */
  readonly cost: SpendCost | null;
};

/**
 * One piece of work, under `cribs/{cribId}/tasks/{taskId}`. Tasks live beside
 * the critters rather than inside them, so the whole crib's queue is one
 * listener, two players can queue work at once without rewriting a shared
 * list, and a task can wait unassigned or move to another critter.
 *
 * Tasks stored before reviews existed lack `report`, `review` and
 * `followUpOf`, those stored before agents could queue work lack
 * `queuedBy`, and those stored before work could be steered lack `message`
 * and `stop`. Every write that changes a task fills in whichever it lacks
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
  /**
   * The job this is a part of, by its task's id, when the critter that queued
   * it manages the one doing it and is sharing its own work out. The report
   * goes to that manager's agent, which waits for it and looks it over, so
   * nobody else is asked to. Set as it's queued, and never changed; `null`
   * for work that stands on its own.
   */
  readonly partOf: string | null;
  /**
   * What its agent needs to know beyond the title, such as what the work is
   * for and how to tell it's done, since it hears nothing else of the job
   * it's a part of. Set as it's queued, and never changed; `null` when the
   * title says it all.
   */
  readonly instructions: string | null;
  /**
   * A message for its agent, waiting for its runner to hand it over. One
   * waits at a time, so nothing said is written over before the agent hears
   * it; the runner clears it as it hands it over. `null` when none waits.
   */
  readonly message: TaskMessage | null;
  /**
   * Someone asked for the work to stop. Its runner stops the agent and ends
   * the task, which keeps this to say who stopped it. `null` otherwise.
   */
  readonly stop: TaskStop | null;
  /**
   * Tasks this one waits for, by id, when a job is split into steps and some
   * need others' work, such as a migration before the API that uses it. It
   * isn't started until each is done, whichever critter does it, so a step
   * never starts on top of work that isn't there yet. Set as it's queued, and
   * never changed; empty for work that waits for nothing.
   */
  readonly after: readonly string[];
  /**
   * What its agent's work cost, written by the write that ends the task, as
   * its report is, and never changed after. `null` until then, and for work
   * no agent did, or one cut short where nobody could measure it.
   */
  readonly spent: TaskSpend | null;
  /**
   * The agent the task asks for by name, such as `codex`, when it suits a
   * cheaper, faster or stronger one than its checkout's. Set as it's queued,
   * and never changed; `null` leaves it to the checkout.
   */
  readonly agent: string | null;
  /**
   * Whether the task is a question to look into, such as why the build is
   * slow, rather than a change: its agent is kept from changing anything, and
   * files what it found as a note for the household. Set as it's queued, and
   * never changed.
   */
  readonly scout: boolean;
  /**
   * Whether the work is to be delivered as a pull request, for someone to
   * look over and land where they look over everything else. It's done on a
   * branch of its own, which its runner pushes once it's done, opening a
   * pull request left as the task's keepsake. Set as it's queued, and never
   * changed.
   */
  readonly pullRequest: boolean;
  /**
   * Someone asked for the finished work's changes to be taken back. Its
   * runner answers once it has tried; someone may ask again once it has.
   * `null` until someone asks.
   */
  readonly undo: TaskUndo | null;
  /**
   * Its pull request is to be merged, asked as its work is accepted in a
   * crib that merges accepted work, and once its runner has tried, what came
   * of it. `null` for work not delivered as a pull request, not accepted, or
   * accepted while the crib didn't merge.
   */
  readonly merge: TaskMerge | null;
  /**
   * The conversation its agent had, so another try at the work can pick it
   * up rather than start afresh, and so can this one, when it waits for its
   * parts and is taken up again. Set while the work is under way, as the
   * agent opens it; `null` before then, and for work no agent did.
   */
  readonly session: TaskSession | null;
};

/**
 * An agent's conversation about a task, as ACP names it. It's kept where the
 * agent ran, so it means something only to the same agent on the same
 * computer, which a critter's home already ties its work to.
 */
export type TaskSession = {
  /** The session's id, as the agent gave it. */
  readonly id: string;
  /** The command that started the agent, so a try with another agent starts afresh. */
  readonly agent: string;
};

/** The most tasks one task waits for, enough for a few steps of a job without a long chain. */
export const mostWaitedFor = 5;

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
  partOf: { kind: "string", maxLength: limits.id, nullable: true },
  instructions: {
    kind: "string",
    maxLength: delegationSettings.instructionsLength,
    nullable: true,
  },
  message: {
    kind: "shape",
    nullable: true,
    fields: {
      id: { kind: "string", maxLength: limits.id },
      text: { kind: "string", maxLength: limits.message },
      by: { kind: "string", maxLength: limits.id },
      at: { kind: "timestamp" },
    },
  },
  stop: {
    kind: "shape",
    nullable: true,
    fields: {
      by: { kind: "string", maxLength: limits.id },
      at: { kind: "timestamp" },
    },
  },
  after: { kind: "list", maxSize: mostWaitedFor },
  spent: {
    kind: "shape",
    nullable: true,
    fields: {
      seconds: { kind: "int", min: 0, max: limits.minute * 60 },
      tokens: { kind: "int", min: 0, max: 1e15, nullable: true },
      cost: {
        kind: "shape",
        nullable: true,
        fields: {
          amount: { kind: "number", min: 0, max: 1e9 },
          currency: { kind: "string", maxLength: 16 },
        },
      },
    },
  },
  agent: { kind: "string", maxLength: limits.agent, nullable: true },
  scout: { kind: "bool" },
  pullRequest: { kind: "bool" },
  undo: {
    kind: "shape",
    nullable: true,
    fields: {
      by: { kind: "string", maxLength: limits.id },
      at: { kind: "timestamp" },
      said: { kind: "string", maxLength: limits.report, nullable: true },
    },
  },
  merge: {
    kind: "shape",
    nullable: true,
    fields: {
      by: { kind: "string", maxLength: limits.id },
      at: { kind: "timestamp" },
      said: { kind: "string", maxLength: limits.report, nullable: true },
    },
  },
  session: {
    kind: "shape",
    nullable: true,
    fields: {
      id: { kind: "string", maxLength: limits.id },
      agent: { kind: "string", maxLength: limits.launch },
    },
  },
};

/**
 * What a task stored before reviews, before agents could queue work, before
 * work could be steered, before tasks could wait for others, before what
 * they cost was kept, before they could ask for an agent, before a task could
 * only look into something, before its agent's conversation was kept, before
 * accepted work's pull request could be merged, or before a manager could
 * share its work out, stands for in the fields those added.
 */
export const olderTaskDefaults = {
  report: null,
  review: null,
  followUpOf: null,
  queuedBy: null,
  partOf: null,
  instructions: null,
  message: null,
  stop: null,
  after: [],
  spent: null,
  agent: null,
  scout: false,
  pullRequest: false,
  undo: null,
  merge: null,
  session: null,
} as const satisfies Pick<
  TaskDocument,
  | "report"
  | "review"
  | "followUpOf"
  | "queuedBy"
  | "partOf"
  | "instructions"
  | "message"
  | "stop"
  | "after"
  | "spent"
  | "agent"
  | "scout"
  | "pullRequest"
  | "undo"
  | "merge"
  | "session"
>;
