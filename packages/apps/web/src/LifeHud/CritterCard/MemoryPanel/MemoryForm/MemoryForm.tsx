import { type FormEvent, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { memorySettings } from "@punktown/models";

import "./memoryForm.css";

type MemoryFormProps = {
  readonly critterName: string;
  /** What it remembers as the form opens. */
  readonly text: string;
  /** Whether it has been written again since, so saving would replace words nobody here has read. */
  readonly changed: boolean;
  /** Has it remember this and nothing else; it rejects when the crib turned the write down. */
  readonly onSave: (text: string) => Promise<void>;
  /** Puts the form away, once saved or on second thoughts. */
  readonly onDone: () => void;
};

/**
 * Changes what a critter remembers, by hand. What's typed stays put if the
 * critter's agent writes its memory meanwhile, and the form says so, rather
 * than swap the words under someone's cursor or quietly write over the agent's.
 */
export const MemoryForm = ({ critterName, text, changed, onSave, onDone }: MemoryFormProps) => {
  const [draft, setDraft] = useState(text);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    setSaving(true);
    setFailed(false);
    onSave(draft.trim())
      .then(onDone)
      .catch(() => {
        setFailed(true);
        setSaving(false);
      });
  };

  return (
    <form
      aria-label={`Change what ${critterName} remembers`}
      className="memory-form"
      onSubmit={handleSubmit}
    >
      <textarea
        aria-label={`What ${critterName} remembers`}
        autoFocus
        className="memory-form__text"
        maxLength={memorySettings.textLength}
        onChange={({ target }) => setDraft(target.value)}
        placeholder="The boiler is serviced each March, by the firm on the fridge."
        rows={8}
        value={draft}
      />
      <p aria-live="polite" className="memory-form__note" data-problem={failed || changed}>
        {failed
          ? "That didn't save. Try again."
          : changed
            ? `${critterName}'s agent has written this again since you opened it. Saving replaces what it wrote.`
            : `Leave it empty to have ${critterName} forget it all.`}
      </p>
      <div className="memory-form__actions">
        <Button className="memory-form__button" onClick={onDone} type="button" variant="ghost">
          Cancel
        </Button>
        <Button className="memory-form__button" disabled={saving} type="submit">
          Save
        </Button>
      </div>
    </form>
  );
};
