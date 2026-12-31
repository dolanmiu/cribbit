import { type FormEvent, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@punktown/core/ui/components/field";
import { Input } from "@punktown/core/ui/components/input";
import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import {
  type AgentKey,
  keyedAgents,
  longestKeyName,
  quotaFrom,
  quotaUnitOf,
  whyNotNamed,
  whyNotSecret,
} from "@punktown/crib/keys";

/** What's wrong with each part of the form, or nothing. */
type Wrong = { readonly name?: string; readonly secret?: string; readonly quota?: string };

type AddKeyProps = {
  /** The keys already here, to tell the new one from. */
  readonly keys: readonly AgentKey[];
  readonly onAdd: (key: AgentKey, secret: string) => Promise<void>;
  readonly onCancel: () => void;
};

/** Adds an API key: which agent it's for, what to call it, the key itself, and its quota. */
export const AddKey = ({ keys, onAdd, onCancel }: AddKeyProps) => {
  const ids = { agent: useId(), name: useId(), secret: useId(), quota: useId() };
  const [agent, setAgent] = useState(keyedAgents[0].id);
  const [wrong, setWrong] = useState<Wrong>({});
  const [saving, setSaving] = useState(false);
  const unit = quotaUnitOf(agent) ?? "tokens";

  const add = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const [name, secret, amount] = ["name", "secret", "quota"].map((part) =>
      String(form.get(part)).trim(),
    );
    const quota = amount === "" ? null : quotaFrom(amount, unit);
    const found: Wrong = {
      name: whyNotNamed(keys, name) ?? undefined,
      secret: whyNotSecret(secret) ?? undefined,
      quota:
        amount !== "" && quota === null
          ? `Write it in ${unit === "USD" ? "dollars, such as 20" : "tokens, such as 5M"}.`
          : undefined,
    };

    setWrong(found);

    if (Object.values(found).every((why) => why === undefined)) {
      setSaving(true);
      onAdd({ id: crypto.randomUUID(), name, agent, quota }, secret).finally(() =>
        setSaving(false),
      );
    }
  };

  return (
    <form aria-label="Add an API key" className="add-key" noValidate onSubmit={add}>
      <div className="here-checkouts__agent">
        <span className="here-checkouts__label" id={ids.agent}>
          For
        </span>
        <ToggleGroup
          aria-labelledby={ids.agent}
          onValueChange={(value: string[]) => value[0] !== undefined && setAgent(value[0])}
          spacing={0}
          value={[agent]}
          variant="outline"
        >
          {keyedAgents.map(({ id, label }) => (
            <ToggleGroupItem key={id} value={id}>
              {label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>
      <Field data-invalid={wrong.name === undefined ? undefined : true}>
        <FieldLabel htmlFor={ids.name}>Name</FieldLabel>
        <Input
          aria-invalid={wrong.name === undefined ? undefined : true}
          autoComplete="off"
          id={ids.name}
          maxLength={longestKeyName}
          name="name"
          placeholder="Such as Work"
        />
        {wrong.name !== undefined && <FieldError>{wrong.name}</FieldError>}
      </Field>
      <Field data-invalid={wrong.secret === undefined ? undefined : true}>
        <FieldLabel htmlFor={ids.secret}>API key</FieldLabel>
        <Input
          aria-invalid={wrong.secret === undefined ? undefined : true}
          autoComplete="off"
          id={ids.secret}
          name="secret"
          spellCheck={false}
          type="password"
        />
        {wrong.secret === undefined ? (
          <FieldDescription>Kept on this computer, readable only by you.</FieldDescription>
        ) : (
          <FieldError>{wrong.secret}</FieldError>
        )}
      </Field>
      <Field data-invalid={wrong.quota === undefined ? undefined : true}>
        <FieldLabel htmlFor={ids.quota}>
          {unit === "USD" ? "Quota a month, in dollars" : "Quota a month, in tokens"}
        </FieldLabel>
        <Input
          aria-invalid={wrong.quota === undefined ? undefined : true}
          autoComplete="off"
          id={ids.quota}
          name="quota"
          placeholder={unit === "USD" ? "Such as 20" : "Such as 5M"}
        />
        {wrong.quota === undefined ? (
          <FieldDescription>
            {unit === "USD"
              ? "Leave it empty for none."
              : "This agent doesn't say what its work costs. Leave it empty for none."}
          </FieldDescription>
        ) : (
          <FieldError>{wrong.quota}</FieldError>
        )}
      </Field>
      <div className="add-key__actions">
        <Button disabled={saving} type="submit">
          Add
        </Button>
        <Button onClick={onCancel} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </form>
  );
};
