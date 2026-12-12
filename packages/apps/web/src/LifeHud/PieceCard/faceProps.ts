import type { Asker, HookRow } from "./pieceHooks";

/** What a face showing one of a piece's hooks needs: the hook, and who to ask to wire it up. */
export type HookFaceProps = {
  readonly row: HookRow;
  /** The critters whose agents could wire it up. */
  readonly askers: readonly Asker[];
  /** Asks a critter's agent to wire it up; rejects when the crib turned the task down. */
  readonly onAsk: (critterId: string) => Promise<void>;
};
