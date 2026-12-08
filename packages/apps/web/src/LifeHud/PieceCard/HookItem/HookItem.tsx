import { useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";

import { PluginIcon } from "../../HudIcon";
import type { Asker, HookRow } from "../pieceHooks";

type HookItemProps = {
  row: HookRow;
  /** The critters whose agents could wire it up. */
  askers: readonly Asker[];
  /** Asks a critter's agent to wire it up; rejects when the crib turned the task down. */
  onAsk: (critterId: string) => Promise<void>;
};

/**
 * One hook on a piece: what it shows (or what it's for, until it's wired),
 * how it was wired and kept, and who to ask. Once a critter has it in hand
 * the card says so instead, since the task's on its queue for all to see.
 */
export const HookItem = ({ row, askers, onAsk }: HookItemProps) => {
  const [failed, setFailed] = useState(false);
  const verb = row.shows === null ? "wire up" : "wire up again";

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
      {row.wiring !== null && <p className="hook-item__wiring">{row.wiring}</p>}
      {row.kept !== null && <p className="hook-item__kept">{row.kept}</p>}

      {row.inHand !== null ? (
        <p className="hook-item__in-hand">{`${row.inHand} is on it.`}</p>
      ) : (
        askers.length > 0 && (
          <div className="hook-item__askers">
            {askers.map((asker) => (
              <Button
                aria-label={`Ask ${asker.name} to ${verb} "${row.label}"`}
                className="hook-item__ask"
                key={asker.id}
                onClick={() => {
                  setFailed(false);
                  onAsk(asker.id).catch(() => setFailed(true));
                }}
                size="sm"
                variant="outline"
              >
                {`Ask ${asker.name}`}
              </Button>
            ))}
          </div>
        )
      )}
      <p aria-live="polite" className="hook-item__note">
        {failed ? "That didn't save. Try again." : null}
      </p>
    </li>
  );
};
