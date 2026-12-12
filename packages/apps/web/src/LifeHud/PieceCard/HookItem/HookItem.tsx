import { PluginIcon } from "../../HudIcon";
import { HookWiring } from "../HookWiring/HookWiring";
import type { Asker, HookRow } from "../pieceHooks";

type HookItemProps = {
  row: HookRow;
  /** The critters whose agents could wire it up. */
  askers: readonly Asker[];
  /** Asks a critter's agent to wire it up; rejects when the crib turned the task down. */
  onAsk: (critterId: string) => Promise<void>;
};

/**
 * One hook on a piece with no face of its own to show it: what it shows (or
 * what it's for, until it's wired), then how it's kept and who to ask.
 */
export const HookItem = ({ row, askers, onAsk }: HookItemProps) => {
  return (
    <li className="hud-slip hook-item" data-wired={row.shows !== null}>
      <h3 className="hook-item__label">
        <PluginIcon />
        {row.label}
      </h3>
      {row.shows === null ? (
        <p className="hook-item__hint">{row.hint}</p>
      ) : (
        <p className="hook-item__shows">{row.shows}</p>
      )}
      <HookWiring askers={askers} onAsk={onAsk} row={row} />
    </li>
  );
};
