import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * Where a critter works, which says what its agent can reach. At a computer it
 * has its checkout's files and commands beside the village's tools. At a
 * writing desk it has the village's tools alone, for a critter that looks
 * after a calendar or an inbox and has no business in anyone's files.
 */
export const workstations = ["computer", "writing-desk"] as const;

export type Workstation = (typeof workstations)[number];

/**
 * Who a critter is and what it's there to do, in the words of the person
 * whose computer runs it, under `cribs/{cribId}/briefs/{critterId}`. Its agent
 * is given it as its system prompt with every task. A critter with none is
 * whatever its agent is out of the box, and so is one whose prompt is blank,
 * which is how one is taken back: it says who took it back, where a missing
 * one can't.
 *
 * It's kept apart from the critter since it says what an agent does on
 * somebody's own computer: only they may change it, where anyone in the crib
 * may rename the critter, and their runner follows nobody else's.
 */
export type BriefDocument = {
  /** The system prompt: what the critter is, what it looks after and how. Blank once taken back. */
  readonly prompt: string;
  readonly workstation: Workstation;
  readonly writtenBy: string;
  readonly writtenAt: Timestamp;
};

export const briefSchema: DocumentSchema<BriefDocument> = {
  prompt: { kind: "string", maxLength: limits.brief },
  workstation: { kind: "oneOf", values: workstations },
  writtenBy: { kind: "string", maxLength: limits.id },
  writtenAt: { kind: "timestamp" },
};
