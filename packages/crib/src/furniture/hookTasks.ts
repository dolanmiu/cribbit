import type { FurnitureKind } from "@punktown/models";

import type { StoredHook } from "../firestore/furnitureStore";
import type { StandingPiece } from "../runningCrib";
import type { QueuedTask } from "../runningCrib";
import { furnitureSpecs } from "./catalogue";
import type { HookSpec } from "./hooks";

/** What a hook is called in a task: the piece's name and what the hook shows. */
const hookName = (kind: FurnitureKind, hook: HookSpec): string => {
  return `the ${furnitureSpecs[kind].name}'s "${hook.label}"`;
};

/**
 * The task that asks a critter's agent to wire `hook` up on piece
 * `pieceId`. It names the piece's id, since that's how the crib's tools find
 * it, and says which tools to use, so any agent can take it from the title.
 */
export const wireUpTitle = (kind: FurnitureKind, hook: HookSpec, pieceId: string): string => {
  return `Wire up ${hookName(kind, hook)} (piece ${pieceId}) with the punktown tools`;
};

/**
 * The task that asks a critter's agent to look `hook` up again, the way it
 * was wired: list_furniture tells the agent how that was.
 */
export const lookAgainTitle = (kind: FurnitureKind, hook: HookSpec, pieceId: string): string => {
  return `Look up ${hookName(kind, hook)} again (piece ${pieceId}), as it was wired up`;
};

/** Tasks still to do, which a refresh already asked for would be among. */
export const stillToDo: ReadonlySet<QueuedTask["state"]> = new Set(["queued", "active", "blocked"]);

/** The key a hook's last refresh is remembered by. */
export const hookKey = ({
  furnitureId,
  hook,
}: Pick<StoredHook, "furnitureId" | "hook">): string => {
  return `${furnitureId} ${hook}`;
};

/**
 * The refreshes `critterId`'s agent is due to do at `nowMs`: one task title
 * for each hook it wired up to be looked up again whose time has come, on a
 * piece that still stands, and that isn't already waiting to be done.
 *
 * A hook is due `everyMinutes` after it was last set, or after this runner
 * last asked for it (`lastAsked`, by `hookKey`), whichever is later, so an
 * agent that fails to set a hook isn't asked again straight away: each ask
 * is an agent's turn, which costs tokens.
 */
export const hooksDue = (crib: {
  readonly furniture: readonly StandingPiece[];
  readonly hooks: readonly StoredHook[];
  readonly tasks: readonly QueuedTask[];
  readonly critterId: string;
  readonly nowMs: number;
  readonly lastAsked: ReadonlyMap<string, number>;
}): { readonly key: string; readonly title: string }[] => {
  const { furniture, hooks, tasks, critterId, nowMs, lastAsked } = crib;
  const waiting = new Set(
    tasks
      .filter((task) => task.critterId === critterId && stillToDo.has(task.state))
      .map(({ title }) => title),
  );

  return hooks.flatMap((stored) => {
    const piece = furniture.find(({ id }) => id === stored.furnitureId);
    const spec =
      piece === undefined
        ? undefined
        : furnitureSpecs[piece.kind].hooks.find(({ key }) => key === stored.hook);

    if (
      piece === undefined ||
      spec === undefined ||
      stored.critterId !== critterId ||
      stored.everyMinutes === 0 ||
      stored.setAtMs === null
    ) {
      return [];
    }

    const key = hookKey(stored);
    const since = Math.max(stored.setAtMs, lastAsked.get(key) ?? stored.setAtMs);
    const title = lookAgainTitle(piece.kind, spec, piece.id);

    return nowMs >= since + stored.everyMinutes * 60_000 && !waiting.has(title)
      ? [{ key, title }]
      : [];
  });
};
