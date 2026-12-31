import { type FormEvent, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@punktown/core/ui/components/field";
import { Input } from "@punktown/core/ui/components/input";
import { limits } from "@punktown/models";

import type { CribSnapshot } from "../../../../crib/cribSnapshot";
import { useCribChoice } from "../../../../CribChooser/CribChoiceContext";

/**
 * The owner names the crib. Every crib starts out with the same name, so
 * once people are in more than one, a name of its own is how they tell
 * them apart. The new name comes back through the crib, for everyone at once.
 */
export const CribName = ({ crib }: { crib: CribSnapshot }) => {
  const { renameCrib } = useCribChoice();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();

  const rename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name")).trim();

    if (name === "") {
      setError("Give the town a name.");
      return;
    }

    if (name === crib.name) {
      setError(null);
      return;
    }

    setError(null);
    setSaving(true);
    renameCrib(crib.cribId, name)
      .catch(() => setError("The name didn't save. Try again."))
      .finally(() => setSaving(false));
  };

  return (
    <form aria-label="Rename the town" className="crib-panel__name" noValidate onSubmit={rename}>
      <Field data-invalid={error === null ? undefined : true}>
        <FieldLabel htmlFor={inputId}>Name</FieldLabel>
        <div className="crib-panel__name-row">
          <Input
            aria-describedby={error === null ? hintId : errorId}
            aria-invalid={error === null ? undefined : true}
            autoComplete="off"
            defaultValue={crib.name}
            id={inputId}
            key={crib.name}
            maxLength={limits.name}
            name="name"
          />
          <Button disabled={saving} type="submit" variant="outline">
            Rename
          </Button>
        </div>
        {error === null ? (
          <FieldDescription id={hintId}>
            Everyone in the town sees it, and so do the people you invite.
          </FieldDescription>
        ) : (
          <FieldError id={errorId}>{error}</FieldError>
        )}
      </Field>
    </form>
  );
};
