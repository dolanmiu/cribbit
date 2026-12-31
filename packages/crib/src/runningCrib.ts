import type {
  AgentActivity,
  AgentErrand,
  AgentQuestion,
  AgentStatus,
  ClockSpeed,
  CribHosting,
  CritterSpecies,
  FurnitureKind,
  GroundPoint,
  ReviewVerdict,
  RunnerKind,
  StoredNeeds,
  TaskSession,
  TaskSpend,
  TaskState,
} from "@punktown/models";

import type { Larder } from "./food/larder";
import type { StoredMeal } from "./food/meal";
import type { StoredHire } from "./hires/hires";
import type { StoredOrder } from "./orders/order";
import type { StoredPet } from "./pets/pets";
import type { PetStock } from "./pets/petSupplies";

/**
 * How long the crib has lived, as it shares it: the minute the clock read when
 * someone last set it, and when that was by the real clock. Every player works
 * out the minute from this, so nothing writes as the minutes pass. It runs
 * until a little after `keptAtMs`, the last time a running computer said it was
 * still running.
 */
export type SharedClock = {
  readonly minute: number;
  readonly speed: ClockSpeed;
  readonly setAtMs: number;
  readonly keptAtMs: number;
};

/** A critter as stored, with its needs as they stood at some meadow minute. */
export type StoredCritter = {
  readonly id: string;
  readonly name: string;
  readonly species: CritterSpecies;
  /** Where its agent works, which only a runner with the same home can run; `null` for anywhere. */
  readonly home: string | null;
  readonly status: AgentStatus;
  /** What its agent is doing at its desk, while it works; `null` otherwise. */
  readonly activity: AgentActivity | null;
  /** What its agent is waiting on someone to allow, while it is blocked; `null` otherwise. */
  readonly question: AgentQuestion | null;
  /** The piece its agent is using a tool at, or on its way to; `null` for none. */
  readonly workingAt: string | null;
  /** The tool its agent is using away from its desk, and the walk there; `null` at its desk. */
  readonly errand: AgentErrand | null;
  /** When its runner last heard from its agent, once the agent has gone quiet at work; `null` otherwise. */
  readonly quietSinceMs: number | null;
  readonly needs: StoredNeeds;
  /** The meal it last made, which it may still be making or eating; `null` if it never has. */
  readonly meal: StoredMeal | null;
  /** What someone last sent it to do, which it may yet set off on, or be at; `null` if nobody has. */
  readonly order: StoredOrder | null;
  /** The runner holding its lease, which may since have stopped beating; `null` if none. */
  readonly runner: string | null;
};

/** A computer running the crib, as its last heartbeat left it. */
export type StoredRunner = {
  readonly id: string;
  readonly uid: string;
  readonly displayName: string;
  readonly kind: RunnerKind;
  /** The home whose critters it runs; `null` for a browser tab, which runs critters with none. */
  readonly home: string | null;
  readonly capacity: number;
  readonly startedAtMs: number;
  readonly heartbeatAtMs: number;
};

/** A task in the crib's queue. */
export type QueuedTask = {
  readonly id: string;
  readonly critterId: string | null;
  readonly title: string;
  readonly state: TaskState;
  readonly order: number;
  /**
   * When it last moved on, by the server's clock (estimated until the server
   * has stamped it): for a finished task, when it finished.
   */
  readonly updatedAtMs: number;
  /** What its agent said it did as it finished; `null` before then, or with no agent. */
  readonly report: string | null;
  /** Someone's verdict on the finished work; `null` until someone looks it over. */
  readonly review: StoredReview | null;
  /** The task it takes up again, when finished work was sent back; `null` for new work. */
  readonly followUpOf: string | null;
  /** The critter whose agent queued it through the crib's tools; `null` when a person did. */
  readonly queuedBy: string | null;
  /** The job it's a part of, by its task's id, when its critter's manager shared it out; `null` for none. */
  readonly partOf: string | null;
  /** What its agent needs to know beyond the title; `null` when the title says it all. */
  readonly instructions: string | null;
  /** A message for its agent, waiting for its runner to hand it over; `null` when none waits. */
  readonly message: StoredMessage | null;
  /** Who asked for the work to stop, and when; `null` unless someone did. */
  readonly stop: StoredStop | null;
  /** Tasks it waits for, by id: it isn't started until each is done. */
  readonly after: readonly string[];
  /** What its agent's work cost, once it ended; `null` before then, or where nobody could tell. */
  readonly spent: TaskSpend | null;
  /** The agent it asks for by name, such as `codex`; `null` leaves it to the checkout's. */
  readonly agent: string | null;
  /** Whether it's a question to look into, which its agent answers changing nothing. */
  readonly scout: boolean;
  /** Whether its work is delivered as a pull request, from a branch of its own. */
  readonly pullRequest: boolean;
  /** Someone's ask to take its finished work's changes back; `null` unless someone asked. */
  readonly undo: StoredUndo | null;
  /** The ask to merge its pull request as its work was accepted; `null` unless one was made. */
  readonly merge: StoredMerge | null;
  /** The conversation its agent opened, for another try to pick up; `null` before then. */
  readonly session: TaskSession | null;
};

export type StoredMessage = {
  readonly id: string;
  readonly text: string;
  readonly by: string;
  readonly atMs: number;
};

/** Someone asking for finished work's changes to be taken back, and its runner's answer. */
export type StoredUndo = {
  readonly by: string;
  readonly atMs: number;
  /** What its runner said came of it; `null` until it has tried. */
  readonly said: string | null;
};

/** Someone accepting work whose pull request is then to be merged, and its runner's answer. */
export type StoredMerge = StoredUndo;

export type StoredStop = {
  readonly by: string;
  readonly atMs: number;
};

/** Someone looking finished work over, as stored. */
export type StoredReview = {
  readonly verdict: ReviewVerdict;
  readonly by: string;
  readonly atMs: number;
};

/**
 * Everything a computer needs to see of a crib to take its share of running
 * it. Every kind of runner (a browser tab, the terminal app, PunkTown's
 * servers) works from this, so they all reach the same answers; the web app
 * adds what it draws, such as the walls, on top.
 */
export type RunningCrib = {
  readonly cribId: string;
  /** What the household calls it, which every player sees over the clock. */
  readonly name: string;
  readonly ownerUid: string;
  readonly hosting: CribHosting;
  readonly clock: SharedClock;
  /** The owner's time zone, which the meadow's daylight follows; `null` until they've opened it since. */
  readonly timeZone: string | null;
  /** How many minutes a task may run before its runner stops it, or `null` for no limit. */
  readonly taskLimitMinutes: number | null;
  /** Whether accepting work delivered as a pull request merges it too. */
  readonly mergeOnAccept: boolean;
  readonly runners: readonly StoredRunner[];
  readonly critters: readonly StoredCritter[];
  readonly tasks: readonly QueuedTask[];
  /** Which critters work for which, and the offers of it still to be answered. */
  readonly hires: readonly StoredHire[];
  /** The pieces standing in the crib, where critters cook and use their agents' tools. */
  readonly furniture: readonly StandingPiece[];
  /** The groceries the crib has, which its critters cook with. */
  readonly larder: Larder;
  /** The crib's cats and dogs, which eat on their own from `petStock`. */
  readonly pets: readonly StoredPet[];
  /** What the crib has from the pet shop: plants to plant, and its pets' food and toys. */
  readonly petStock: PetStock;
};

/**
 * A piece of furniture standing in the crib. Running a crib needs to know
 * where each stands, since a tool waits while its critter walks there.
 */
export type StandingPiece = {
  readonly id: string;
  readonly kind: FurnitureKind;
  readonly at: GroundPoint;
  readonly rotation: number;
  /** The storey it stands on, left out on the ground. */
  readonly storey?: number;
};
