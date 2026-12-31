import { useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import type { KeptElsewhere } from "@punktown/models";

import type { CribSnapshot } from "../../../crib/cribSnapshot";
import type { Asker } from "../pieceHooks";
import { copiedLine } from "./keptElsewhere";

import "./keptElsewhere.css";

type CopiedFromProps = {
  readonly keptIn: KeptElsewhere;
  readonly crib: Pick<CribSnapshot, "critters">;
  /** Who's copying it now, if anyone. */
  readonly inHand: string | null;
  /** The critters whose agents could copy it. */
  readonly askers: readonly Asker[];
  /** Asks a critter to copy it again; rejects when the crib turned the task down. */
  readonly onAsk: (critterId: string) => Promise<void>;
};

/**
 * Where something copied into the crib is really kept, such as a Notion
 * page: a link there, how its agent copies it and how often, and a way to
 * ask a critter to copy it again now.
 */
export const CopiedFrom = ({ keptIn, crib, inHand, askers, onAsk }: CopiedFromProps) => {
  const [failed, setFailed] = useState(false);

  return (
    <div className="kept-elsewhere">
      <p className="kept-elsewhere__label">
        {"Copied from "}
        <a href={keptIn.where} rel="noreferrer" target="_blank">
          {new URL(keptIn.where).host}
        </a>
      </p>
      <p className="kept-elsewhere__muted">{keptIn.wiring}</p>
      <p className="kept-elsewhere__muted">{copiedLine(keptIn, crib)}</p>
      {inHand !== null ? (
        <p className="kept-elsewhere__in-hand">{`${inHand} is on it.`}</p>
      ) : (
        <div className="kept-elsewhere__askers">
          {askers.map((asker) => (
            <Button
              aria-label={`Ask ${asker.name} to copy it again`}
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
      )}
      <p aria-live="polite" className="kept-elsewhere__note">
        {failed ? "That didn't save. Try again." : null}
      </p>
    </div>
  );
};
