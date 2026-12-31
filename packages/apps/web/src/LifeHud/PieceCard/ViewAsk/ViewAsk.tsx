import { type FormEvent, type ReactNode, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Field, FieldLabel } from "@punktown/core/ui/components/field";
import { Input } from "@punktown/core/ui/components/input";

import type { Asker } from "../pieceHooks";

import "./viewAsk.css";

type ViewAskProps = {
  /** What it already shows, to change a word of rather than say again. */
  readonly asked?: string;
  readonly placeholder?: string;
  /** How much there's room to say. */
  readonly room: number;
  /** The critters whose agents could build it. */
  readonly askers: readonly Asker[];
  /** Asks a critter to build it; rejects when the crib turned the task down. */
  readonly onAsk: (critterId: string, asked: string) => Promise<void>;
  /** What else there is to choose, above the words. */
  readonly children?: ReactNode;
};

/**
 * What someone wants a piece to show, in their own words, and a critter to
 * ask. Its agent picks how to show it, so there's nothing else to set up.
 */
export const ViewAsk = ({ asked, placeholder, room, askers, onAsk, children }: ViewAskProps) => {
  const wordsId = useId();
  const noteId = useId();
  const [note, setNote] = useState<string | null>(null);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const critterId = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ?? "";
    const words = String(new FormData(event.currentTarget).get("asked") ?? "").trim();

    if (words === "") {
      setNote("Say what it should show.");
      return;
    }

    setNote(null);
    onAsk(critterId, words).catch(() => setNote("That didn't save. Try again."));
  };

  return (
    <form className="view-ask" noValidate onSubmit={submit}>
      {children}
      <Field data-invalid={note === null ? undefined : true}>
        <FieldLabel htmlFor={wordsId}>What should it show?</FieldLabel>
        <Input
          aria-describedby={noteId}
          autoComplete="off"
          defaultValue={asked}
          id={wordsId}
          maxLength={room}
          name="asked"
          placeholder={placeholder}
        />
      </Field>
      <div className="view-ask__askers">
        {askers.map(({ id, name }) => (
          <Button
            aria-label={`Ask ${name} to build it`}
            key={id}
            size="sm"
            type="submit"
            value={id}
            variant="outline"
          >
            {`Ask ${name}`}
          </Button>
        ))}
      </div>
      <p aria-live="polite" className="view-ask__note" id={noteId}>
        {note}
      </p>
    </form>
  );
};
