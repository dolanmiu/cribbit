import { type FormEvent, useId, useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import type { StoredBrief } from "@cribbit/crib";
import type { NewBrief } from "@cribbit/crib/firestore";
import { limits, type Workstation } from "@cribbit/models";

type BriefFormProps = {
  readonly critterName: string;
  readonly brief: StoredBrief | null;
  readonly readOnly: boolean;
  /** Saves it, or takes it back with `null`. */
  readonly onSave: (brief: NewBrief | null) => Promise<void>;
};

type WorkstationChoice = {
  readonly value: Workstation;
  readonly name: string;
  readonly note: string;
};

/** What a critter can work at, the one that reaches least first, which a new critter starts at. */
const workstationChoices: readonly WorkstationChoice[] = [
  {
    value: "writing-desk",
    name: "A writing desk",
    note: "Your plugins, boards and notes. It isn't given your files or a way to run commands.",
  },
  {
    value: "computer",
    name: "A computer",
    note: "All of that, and the files and commands of the folder it lives in, for work on code.",
  },
];

const example =
  "You look after my calendar and my inbox. Each morning, tell me what's on and who needs a reply. " +
  "Never send or book anything without asking me first.";

/** The prompt and the workstation, as one form, or as plain reading for someone who can't change them. */
export const BriefForm = ({ critterName, brief, readOnly, onSave }: BriefFormProps) => {
  const promptId = useId();
  const [prompt, setPrompt] = useState(brief?.prompt ?? "");
  const [workstation, setWorkstation] = useState<Workstation>(
    brief?.workstation ?? workstationChoices[0].value,
  );
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = (next: NewBrief | null): void => {
    setSaving(true);
    setFailed(false);
    onSave(next)
      .catch(() => setFailed(true))
      .finally(() => setSaving(false));
  };
  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    save({ prompt: prompt.trim(), workstation });
  };

  return (
    <form className="brief-form" onSubmit={handleSubmit}>
      <label className="brief-form__label" htmlFor={promptId}>
        {`What ${critterName} is and does`}
      </label>
      <textarea
        className="brief-form__prompt"
        id={promptId}
        maxLength={limits.brief}
        onChange={({ target }) => setPrompt(target.value)}
        placeholder={readOnly ? "Nobody has said yet." : example}
        readOnly={readOnly}
        rows={8}
        value={prompt}
      />

      <fieldset className="brief-form__stations" disabled={readOnly}>
        <legend className="brief-form__label">{`Where ${critterName} works`}</legend>
        {workstationChoices.map((choice) => (
          <label className="brief-form__station" key={choice.value}>
            <input
              checked={workstation === choice.value}
              className="brief-form__radio"
              name="workstation"
              onChange={() => setWorkstation(choice.value)}
              type="radio"
              value={choice.value}
            />
            <span className="brief-form__station-name">{choice.name}</span>
            <span className="brief-form__station-note">{choice.note}</span>
          </label>
        ))}
      </fieldset>

      {failed && (
        <p className="brief-form__problem" role="alert">
          That didn't save. Try again.
        </p>
      )}

      {!readOnly && (
        <div className="brief-form__actions">
          {brief !== null && (
            <Button disabled={saving} onClick={() => save(null)} type="button" variant="ghost">
              Clear
            </Button>
          )}
          <Button disabled={saving || prompt.trim() === ""} type="submit">
            Save
          </Button>
        </div>
      )}
    </form>
  );
};
