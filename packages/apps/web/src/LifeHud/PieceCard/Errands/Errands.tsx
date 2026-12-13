import { useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { errandsAt } from "@cribbit/crib";
import type { Errand, FurnitureKind } from "@cribbit/models";

import type { OpenCrib } from "../../../crib/cribSnapshot";
import { findCritter, type Household } from "../../../critters/critter";
import { errandNote } from "./errandNote";

import "./errands.css";

type ErrandsProps = {
  readonly pieceId: string;
  readonly kind: FurnitureKind;
  readonly household: Household;
  /** The meadow minute now, to say whether a critter sent here has come yet. */
  readonly minute: number;
  /** Who goes unless another is picked: the critter picked last in the HUD. */
  readonly sender: string;
  /** The critters at the piece now, by id, whether sent or not. */
  readonly using: readonly string[];
  readonly onSend: OpenCrib["sendCritter"];
};

/** How sending a critter has gone: not tried, on its way to the crib, or turned down. */
type Sending = "idle" | "sending" | "failed";

/**
 * Sends a critter to the piece, as a life-sim player clicks a television and
 * presses "Watch", or a fridge and presses "Prepare food": pick who goes,
 * then what they do there. The critter goes once it's free, which the card
 * says, and a piece with nothing to send a critter for has no buttons.
 */
export const Errands = ({
  pieceId,
  kind,
  household,
  minute,
  sender,
  using,
  onSend,
}: ErrandsProps) => {
  const errands = errandsAt(kind);
  const [who, setWho] = useState(sender);
  const [sending, setSending] = useState<Sending>("idle");
  const critter = findCritter(household, who);
  const note = errandNote(critter, pieceId, minute, using.includes(critter.id));

  if (errands.length === 0) {
    return null;
  }

  const send = (errand: Errand) => {
    setSending("sending");
    onSend(critter.id, pieceId, errand).then(
      () => setSending("idle"),
      () => setSending("failed"),
    );
  };

  return (
    <div className="errands">
      {household.length > 1 && (
        <ToggleGroup
          aria-label="Who goes"
          className="errands__who"
          onValueChange={(values: readonly string[]) => {
            if (values[0] !== undefined) {
              setWho(values[0]);
            }
          }}
          value={[critter.id]}
        >
          {household.map(({ id, name }) => (
            <ToggleGroupItem className="errands__critter" key={id} value={id}>
              {name}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      <div aria-label={`What ${critter.name} does here`} className="errands__verbs" role="group">
        {errands.map(({ errand, verb }) => (
          <Button
            className="errands__verb"
            disabled={sending === "sending"}
            key={errand}
            onClick={() => send(errand)}
            size="sm"
            variant="outline"
          >
            {verb}
          </Button>
        ))}
      </div>
      <p aria-live="polite" className="hud-card__lede">
        {sending === "failed"
          ? `${critter.name} couldn't be sent. Try again?`
          : (note ?? `${critter.name} comes over once it's free.`)}
      </p>
    </div>
  );
};
