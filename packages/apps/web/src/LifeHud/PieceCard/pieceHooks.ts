import {
  fullLevel,
  furnitureSpecs,
  type HookKind,
  type HookSpec,
  lookAgainTitle,
  type StoredCritter,
  wireUpTitle,
} from "@cribbit/crib";
import type { StoredHook } from "@cribbit/crib/firestore";

import type { CribSnapshot } from "../../crib/cribSnapshot";
import type { PlacedFurniture } from "../../furniture/footprint";

/** A critter whose agent could be asked to wire a hook up. */
export type Asker = { readonly id: string; readonly name: string };

/** One of a piece's hooks, as its card shows it. */
export type HookRow = {
  readonly key: string;
  readonly label: string;
  /** Where the value might come from, to say what the hook is for before it's wired. */
  readonly hint: string;
  /** What it shows, written out; `null` until an agent wires it up. */
  readonly shows: string | null;
  /** What it holds as the agent wrote it, such as "72" for a level; `null` until it's wired. */
  readonly value: string | null;
  /** How the agent wired it up, in its own words. */
  readonly wiring: string | null;
  /** Who wired it, and how often its terminal looks it up again. */
  readonly kept: string | null;
  /** The critter whose agent has it in hand now, if one does. */
  readonly inHand: string | null;
  /** The task that asks an agent to wire it up. */
  readonly wireUp: string;
};

const shownAs: Record<HookKind, (value: string) => string> = {
  text: (value) => value,
  count: (value) => value,
  level: (value) => `${value} of ${fullLevel}`,
};

/** How often, in words: "hour", "3 hours", "day" or "90 minutes". */
export const everyLabel = (minutes: number): string => {
  const [count, unit] =
    minutes % (24 * 60) === 0
      ? [minutes / (24 * 60), "day"]
      : minutes % 60 === 0
        ? [minutes / 60, "hour"]
        : [minutes, "minute"];

  return count === 1 ? unit : `${count} ${unit}s`;
};

const keptBy = (stored: StoredHook, wiredBy: string): string => {
  return stored.everyMinutes === 0
    ? `Wired by ${wiredBy}, set once`
    : `Wired by ${wiredBy}, looked up again every ${everyLabel(stored.everyMinutes)}`;
};

/** Tasks still to do: asking again while one waits would only queue the same work twice. */
export const stillToDo = new Set(["queued", "active", "blocked"]);

/**
 * Every hook on `piece`, with what it shows and who keeps it, for its card.
 * A hook counts as in hand while a task to wire it up or look it up again is
 * still to do, so the card says who's on it rather than asking twice.
 */
export const pieceHooks = (
  piece: PlacedFurniture,
  crib: Pick<CribSnapshot, "critters" | "hooks" | "tasks">,
): HookRow[] => {
  const nameOf = (critterId: string): string =>
    crib.critters.find(({ id }) => id === critterId)?.name ?? "a critter that's left";

  return furnitureSpecs[piece.kind].hooks.map((spec: HookSpec) => {
    const stored = crib.hooks.find(
      ({ furnitureId, hook }) => furnitureId === piece.id && hook === spec.key,
    );
    const asks = new Set([
      wireUpTitle(piece.kind, spec, piece.id),
      lookAgainTitle(piece.kind, spec, piece.id),
    ]);
    const task = crib.tasks.find(
      ({ title, state, critterId }) =>
        critterId !== null && stillToDo.has(state) && asks.has(title),
    );

    return {
      key: spec.key,
      label: spec.label,
      hint: spec.hint,
      shows: stored === undefined ? null : shownAs[spec.kind](stored.value),
      value: stored?.value ?? null,
      wiring: stored?.wiring ?? null,
      kept: stored === undefined ? null : keptBy(stored, nameOf(stored.critterId)),
      inHand: task?.critterId == null ? null : nameOf(task.critterId),
      wireUp: wireUpTitle(piece.kind, spec, piece.id),
    };
  });
};

/**
 * The critters that could be asked to wire a hook up: those with an agent,
 * which only a checkout's critters have.
 */
export const askers = (critters: readonly StoredCritter[]): Asker[] => {
  return critters.filter(({ home }) => home !== null).map(({ id, name }) => ({ id, name }));
};
