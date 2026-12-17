import { type GroundPoint, groundPointSpec } from "./ground";
import { limits } from "./limits";
import type { DocumentSchema, NumberSpec, Timestamp } from "./schema";

/** How an agent's work is going, which is what its critter shows the household. */
export const agentStatuses = ["working", "blocked", "complete"] as const;

export type AgentStatus = (typeof agentStatuses)[number];

/**
 * What a working agent is doing at the moment, in the meadow's words: the
 * kind of step it last took. Reading, searching, running a command and
 * fetching from the web each send its critter somewhere in the work yard;
 * writing keeps it at its desk; thinking has it pondering there.
 */
export const agentActivities = [
  "reading",
  "writing",
  "searching",
  "running",
  "fetching",
  "thinking",
] as const;

export type AgentActivity = (typeof agentActivities)[number];

/**
 * How a person can answer an agent that asks before it acts: allow this once,
 * allow it for the rest of the task, or not allow it.
 */
export const permissionAnswers = ["once", "always", "no"] as const;

export type PermissionAnswer = (typeof permissionAnswers)[number];

/**
 * What a critter's agent is waiting on someone to allow, so anyone in the
 * meadow can answer it, not just the person at the terminal running it. Its
 * runner asks and clears it; any member may answer it once, which the runner
 * reads back and passes to the agent. Each question has its own id, so an
 * answer to one never reaches the next.
 */
export type AgentQuestion = {
  readonly id: string;
  /** What the agent wants to do, as the agent put it. */
  readonly action: string;
  /**
   * What would actually run or change, from the step itself rather than the
   * agent's description of it, such as the command; `null` when it says none.
   */
  readonly detail: string | null;
  /**
   * Whether the agent offers to allow this just once. One that doesn't is
   * never sent a wider answer in its place.
   */
  readonly canOnce: boolean;
  /** Whether the agent offers to stop asking about this for the rest of the task. */
  readonly canAlways: boolean;
  /** How someone answered it, or `null` while it waits. */
  readonly answer: PermissionAnswer | null;
};

/** The hand-drawn creatures a critter can be, each with its own portrait. */
export const critterSpecies = ["frog", "rabbit", "bear"] as const;

export type CritterSpecies = (typeof critterSpecies)[number];

/** What every critter has to keep topped up, as a life-sim resident does. */
export const needKinds = ["hunger", "energy", "fun", "social", "hygiene", "comfort"] as const;

export type NeedKind = (typeof needKinds)[number];

/** How full each need is, from 0 (empty) to 100 (topped up). */
export type NeedLevels = Readonly<Record<NeedKind, number>>;

/**
 * A critter's needs as they stood at one meadow minute. Needs change every
 * minute, so rather than write each tick, a critter stores where its needs
 * stood and when, and every player steps them on from there to the shared
 * clock's minute. Only a change the simulation cannot predict, such as the
 * agent's status changing, writes a fresh snapshot.
 */
export type StoredNeeds = {
  readonly levels: NeedLevels;
  readonly tending: NeedKind | null;
  readonly minute: number;
};

/**
 * An agent as it lives in the meadow, under `cribs/{cribId}/critters/{critterId}`.
 * Its work queue is the crib's `tasks` collection, so tasks can be queued
 * before anyone takes them and handed between critters.
 */
export type CritterDocument = {
  readonly name: string;
  readonly species: CritterSpecies;
  /**
   * Where the critter's agent works, or `null` for a critter any browser tab
   * can run. An agent can only work in the checkout it was set up in, so only
   * a runner offering the same home may run it. Its terminal makes the key,
   * which says nothing about the machine or the path it stands for.
   */
  readonly home: string | null;
  readonly status: AgentStatus;
  /**
   * What its agent is doing right now, while it works, or `null`. Only the
   * kind of step is stored, never the step itself, which can name files and
   * commands. Its runner writes it when it changes, at most every
   * `runnerSettings.activityEverySeconds`, and clears it with every change of
   * status.
   */
  readonly activity: AgentActivity | null;
  /**
   * What its agent is waiting on someone to allow, while it is blocked, or
   * `null`. Its runner writes it, and every change of status clears it.
   */
  readonly question: AgentQuestion | null;
  /**
   * The piece of furniture its agent is working at through the crib's tools,
   * such as the kanban board it moves cards on, or `null`. The meadow sends
   * the critter there. Its runner writes it with the activity, and clears it
   * with every change of status and every step the agent takes away from it.
   */
  readonly workingAt: string | null;
  /**
   * When its runner last heard anything from its agent, once the agent has
   * said nothing for `runnerSettings.quietAfterSeconds`, or `null`. An agent
   * can hang on a dialog it can't show or a network call, or loop, and its
   * critter would otherwise sit working at its desk forever. Its runner
   * writes it, and clears it when the agent speaks again and with every
   * change of status. Time waiting on someone's answer never counts.
   */
  readonly quietSince: Timestamp | null;
  readonly position: GroundPoint;
  readonly needs: StoredNeeds;
  readonly createdAt: Timestamp;
};

const level: NumberSpec = { kind: "number", min: 0, max: 100 };

export const critterSchema: DocumentSchema<CritterDocument> = {
  name: { kind: "string", maxLength: limits.name },
  species: { kind: "oneOf", values: critterSpecies },
  home: { kind: "string", maxLength: limits.id, nullable: true },
  status: { kind: "oneOf", values: agentStatuses },
  activity: { kind: "oneOf", values: agentActivities, nullable: true },
  question: {
    kind: "shape",
    nullable: true,
    fields: {
      id: { kind: "string", maxLength: limits.id },
      action: { kind: "string", maxLength: limits.action },
      detail: { kind: "string", maxLength: limits.detail, nullable: true },
      canOnce: { kind: "bool" },
      canAlways: { kind: "bool" },
      answer: { kind: "oneOf", values: permissionAnswers, nullable: true },
    },
  },
  workingAt: { kind: "string", maxLength: limits.id, nullable: true },
  quietSince: { kind: "timestamp", nullable: true },
  position: groundPointSpec,
  needs: {
    kind: "shape",
    fields: {
      levels: {
        kind: "shape",
        fields: {
          hunger: level,
          energy: level,
          fun: level,
          social: level,
          hygiene: level,
          comfort: level,
        },
      },
      tending: { kind: "oneOf", values: needKinds, nullable: true },
      minute: { kind: "int", min: 0, max: limits.minute },
    },
  },
  createdAt: { kind: "timestamp" },
};
