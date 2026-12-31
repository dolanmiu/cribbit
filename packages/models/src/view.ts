import { limits } from "./limits";
import type { DocumentSchema, Timestamp } from "./schema";

/**
 * How much a view may hold. A reading is one document, which Firestore stops
 * at a megabyte, and everyone with the piece open downloads it whole.
 */
export const viewSettings = {
  /** A recipe: which tools to call and what to draw with their answers. */
  recipeLength: 40_000,
  /** What a reading holds, written out as JSON. */
  readingLength: 300_000,
  /** What someone asked a view to show, in their own words. */
  askedLength: 300,
  /** What a service says to ask it for to get the page before one. */
  olderLength: 500,
  /** How soon a reading that failed is tried again, however often the view is read. */
  retryMinutes: 5,
  /** How long before an agent is asked again to mend a view that's still broken. */
  mendAgainHours: 24,
  /** How long someone waits for a computer to answer what they ask of a view. */
  answerSeconds: 45,
} as const;

/**
 * What a piece of furniture shows from a service, under
 * `cribs/{cribId}/views/{furnitureId}`: one to a piece. An agent builds it
 * once, and from then on it's read without an AI, by the computer that runs
 * the critter that built it, since that's where the service is signed in to.
 *
 * Its recipe calls tools on that computer, so only whoever runs the critter
 * may write one. Everyone in the crib sees what it shows.
 */
export type ViewDocument = {
  /**
   * The recipe, as JSON (`viewSpec` in `@punktown/crib/views`). It's kept as
   * text because it nests deeper than Firestore allows, and is checked
   * whenever it's read.
   */
  readonly recipe: string;
  /** What it was asked to show, which building it again goes by. */
  readonly asked: string;
  /** The critter whose agent built it, and whose computer reads it. */
  readonly critterId: string;
  readonly builtBy: string;
  readonly builtAt: Timestamp;
};

export const viewSchema: DocumentSchema<ViewDocument> = {
  recipe: { kind: "string", maxLength: viewSettings.recipeLength },
  asked: { kind: "string", maxLength: viewSettings.askedLength },
  critterId: { kind: "string", maxLength: limits.id },
  builtBy: { kind: "string", maxLength: limits.id },
  builtAt: { kind: "timestamp" },
};

/**
 * Why a view couldn't be read again: the service `changed` how it answers, so
 * the recipe needs mending, or it was `unreachable`, which may pass.
 */
export const viewTroubles = ["changed", "unreachable"] as const;

export type ViewTrouble = (typeof viewTroubles)[number];

/**
 * The last good reading of a view, under
 * `cribs/{cribId}/viewReadings/{furnitureId}`, and how the latest try went.
 * It's apart from the view because it changes every few minutes and may be
 * large, so only someone with the piece open follows it.
 */
export type ViewReadingDocument = {
  /** What each block draws, as JSON (`BlockReading`s in `@punktown/crib/views`). */
  readonly blocks: string;
  readonly readAt: Timestamp;
  /** When it was last tried, which is later than `readAt` while there's trouble. */
  readonly triedAt: Timestamp;
  readonly trouble: ViewTrouble | null;
  /** What went wrong, in words for whoever mends it. */
  readonly problem: string | null;
  /** When an agent was last asked to mend it, or `null` once it reads well. */
  readonly mendAskedAt: Timestamp | null;
  /** The view's critter, whose runner reads it. */
  readonly critterId: string;
  readonly readBy: string;
};

export const viewReadingSchema: DocumentSchema<ViewReadingDocument> = {
  blocks: { kind: "string", maxLength: viewSettings.readingLength },
  readAt: { kind: "timestamp" },
  triedAt: { kind: "timestamp" },
  trouble: { kind: "oneOf", values: viewTroubles, nullable: true },
  problem: { kind: "string", maxLength: limits.detail, nullable: true },
  mendAskedAt: { kind: "timestamp", nullable: true },
  critterId: { kind: "string", maxLength: limits.id },
  readBy: { kind: "string", maxLength: limits.id },
};

/**
 * Something a person asks of a view from their browser, under
 * `cribs/{cribId}/viewAsks/{askId}`: to read it again now, or for an older
 * page of a chat. Only the computer that reads the view can reach the
 * service, so it answers here. Whoever asked clears it away.
 */
export type ViewAskDocument = {
  readonly furnitureId: string;
  /** The view's critter, whose runner answers. */
  readonly critterId: string;
  /** What to ask the service for to get an older page, or `null` to read it again. */
  readonly older: string | null;
  /** The older page, as JSON, or `null` when there's none to give. */
  readonly answer: string | null;
  /** Why it couldn't be done. */
  readonly problem: string | null;
  readonly over: boolean;
  readonly askedBy: string;
  readonly askedAt: Timestamp;
};

export const viewAskSchema: DocumentSchema<ViewAskDocument> = {
  furnitureId: { kind: "string", maxLength: limits.id },
  critterId: { kind: "string", maxLength: limits.id },
  older: { kind: "string", maxLength: viewSettings.olderLength, nullable: true },
  answer: { kind: "string", maxLength: viewSettings.readingLength, nullable: true },
  problem: { kind: "string", maxLength: limits.detail, nullable: true },
  over: { kind: "bool" },
  askedBy: { kind: "string", maxLength: limits.id },
  askedAt: { kind: "timestamp" },
};
