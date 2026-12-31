import { type FurnitureKind, limits } from "@punktown/models";

import { furnitureSpecs } from "../furniture/catalogue";
import { stillToDo } from "../furniture/hookTasks";
import type { QueuedTask } from "../runningCrib";

type Piece = { readonly id: string; readonly kind: FurnitureKind };

/** How every task about a piece's view names it, for the agent to find it by and PunkTown to. */
const withTool = (pieceId: string): string => `with show_view (piece ${pieceId}): `;

const onPiece = ({ id, kind }: Piece): string => {
  return `on the ${furnitureSpecs[kind].name.toLowerCase()} ${withTool(id)}`;
};

const showing = (plugin: string, piece: Piece): string => `Show ${plugin} ${onPiece(piece)}`;
const building = (piece: Piece): string => `Build the view again ${onPiece(piece)}`;

const cut = (opening: string, words: string): string => {
  return `${opening}${words.replace(/\s+/g, " ").trim()}`.slice(0, limits.title);
};

/**
 * How much someone can say of what a view should show, since a task is one
 * line and names its piece and its plugin first.
 */
export const roomToAsk = (plugin: string, piece: Piece): number => {
  return limits.title - Math.max(showing(plugin, piece).length, building(piece).length);
};

/** The task that asks a critter's agent to show a plugin's data on a piece. */
export const showViewTitle = (plugin: string, piece: Piece, asked: string): string => {
  return cut(showing(plugin, piece), asked);
};

/** The task that asks for a view to be built again from scratch, as `asked`. */
export const rebuildViewTitle = (piece: Piece, asked: string): string => {
  return cut(building(piece), asked);
};

/** The task that asks for a view to be mended, once its service answers in a way it can't read. */
export const mendViewTitle = (piece: Piece): string => {
  return cut(
    `Mend the view ${onPiece(piece)}`,
    "read_view says what went wrong when it was last read",
  );
};

/** The task about a piece's view that's queued or under way, if there is one. */
export const viewTaskInHand = (
  tasks: readonly QueuedTask[],
  pieceId: string,
): QueuedTask | undefined => {
  return tasks.find(
    ({ title, state }) => stillToDo.has(state) && title.includes(withTool(pieceId)),
  );
};
