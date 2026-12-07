import { type GroundPoint, groundPointSpec } from "./ground";
import { limits } from "./limits";
import type { DocumentSchema, NumberSpec, Timestamp } from "./schema";

/** How an agent's work is going, which is what its critter shows the household. */
export const agentStatuses = ["working", "blocked", "complete"] as const;

export type AgentStatus = (typeof agentStatuses)[number];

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
  readonly status: AgentStatus;
  readonly position: GroundPoint;
  readonly needs: StoredNeeds;
  readonly createdAt: Timestamp;
};

const level: NumberSpec = { kind: "number", min: 0, max: 100 };

export const critterSchema: DocumentSchema<CritterDocument> = {
  name: { kind: "string", maxLength: limits.name },
  species: { kind: "oneOf", values: critterSpecies },
  status: { kind: "oneOf", values: agentStatuses },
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
