import { type FormEvent, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";

import type { Asker } from "../pieceHooks";
import { whereProblem } from "./keptElsewhere";

import "./keptElsewhere.css";

type KeepElsewhereFormProps = {
  /** What the address is for, such as "Keep it somewhere else, such as Notion". */
  readonly label: string;
  /** What each critter is asked to do with it, such as "keep it there". */
  readonly asking: string;
  /** Who's on it now, if anyone. */
  readonly inHand: string | null;
  /** The critters whose agents could copy it. */
  readonly askers: readonly Asker[];
  /** Asks a critter to copy what's at `where`; rejects when the crib turned the task down. */
  readonly onAsk: (critterId: string, where: string) => Promise<void>;
};

/**
 * A pasted address and a critter to copy what's there into the crib, such as
 * a Notion page. PunkTown never reaches Notion itself: the critter's agent
 * reads it with its own tools, so asking is all the player does.
 */
export const KeepElsewhereForm = ({
  label,
  asking,
  inHand,
  askers,
  onAsk,
}: KeepElsewhereFormProps) => {
  const addressId = useId();
  const [note, setNote] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const form = event.currentTarget;
    const critterId = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ?? "";
    const where = String(new FormData(form).get("where") ?? "").trim();
    const problem = whereProblem(where);

    setNote(problem);

    if (problem === null) {
      onAsk(critterId, where)
        .then(() => form.reset())
        .catch(() => setNote("That didn't save. Try again."));
    }
  };

  if (inHand !== null) {
    return <p className="kept-elsewhere__in-hand">{`${inHand} is on it.`}</p>;
  }

  return askers.length === 0 ? null : (
    <form className="kept-elsewhere" noValidate onSubmit={submit}>
      <label className="kept-elsewhere__muted" htmlFor={addressId}>
        {label}
      </label>
      <input
        className="kept-elsewhere__address"
        id={addressId}
        name="where"
        placeholder="https://www.notion.so/…"
        type="url"
      />
      <div className="kept-elsewhere__askers">
        {askers.map((asker) => (
          <Button
            aria-label={`Ask ${asker.name} to ${asking}`}
            key={asker.id}
            size="sm"
            type="submit"
            value={asker.id}
            variant="outline"
          >
            {`Ask ${asker.name}`}
          </Button>
        ))}
      </div>
      <p aria-live="polite" className="kept-elsewhere__note">
        {note}
      </p>
    </form>
  );
};
