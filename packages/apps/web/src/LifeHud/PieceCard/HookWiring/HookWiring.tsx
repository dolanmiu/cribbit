import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";

import type { Asker, HookRow } from "../pieceHooks";

type HookWiringProps = {
  readonly row: HookRow;
  /** The critters whose agents could wire it up. */
  readonly askers: readonly Asker[];
  /** Asks a critter's agent to wire it up; rejects when the crib turned the task down. */
  readonly onAsk: (critterId: string) => Promise<void>;
};

/**
 * How one of a piece's hooks is kept: how its agent wired it, who looks it up
 * and how often, and who to ask to wire it up (again). Once a critter has it
 * in hand it says so instead, since the task's on its queue for all to see.
 * Under a hook's own line, or a face such as a calendar's page.
 */
export const HookWiring = ({ row, askers, onAsk }: HookWiringProps) => {
  const [failed, setFailed] = useState(false);
  const verb = row.shows === null ? "wire up" : "wire up again";

  return (
    <>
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
    </>
  );
};
