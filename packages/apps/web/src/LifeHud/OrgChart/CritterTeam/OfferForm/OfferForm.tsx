import { type FormEvent, useId, useState } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { Field, FieldLabel } from "@punktown/core/ui/components/field";
import { hireStanding, whyNotHire } from "@punktown/crib";
import { hireSettings } from "@punktown/models";

import type { CritterHires, InhabitedCrib } from "../../../../crib/cribSnapshot";
import { nameIn } from "../hireWords";

import "./offerForm.css";

type OfferFormProps = {
  readonly crib: Pick<InhabitedCrib, "critters" | "hires">;
  /** The critter that would hand out the work. */
  readonly manager: string;
  readonly onOffer: CritterHires["offer"];
};

type Note = { readonly tone: "offered" | "failed"; readonly text: string };

/** Who `manager` could still take on, leaving out anyone thinking about it already. */
const whoCould = (crib: Pick<InhabitedCrib, "critters" | "hires">, manager: string) =>
  crib.critters.filter(
    ({ id }) =>
      whyNotHire(crib, manager, id) === null &&
      !crib.hires.some(
        (hire) => hire.manager === manager && hire.hired === id && hireStanding(hire) === "offered",
      ),
  );

/** Why nobody can be taken on, which comes down to the manager when it can't agree to anything. */
const whyNobody = (
  { critters }: Pick<InhabitedCrib, "critters">,
  manager: string,
  name: string,
): string => {
  const withAgents = critters.filter(({ home }) => home !== null);

  if (!withAgents.some(({ id }) => id === manager)) {
    return `${name} has no agent, so it can't take on a team. Run punktown in a checkout to bring one that can.`;
  }

  return withAgents.length === 1
    ? `${name} is the only one with an agent. Run punktown in another checkout to bring it some company.`
    : `Everyone who could work for ${name} does already, or has it working for them.`;
};

/**
 * Suggests somebody to work for a critter, and what they'd do. It's only a
 * suggestion: the two of them each have their own agent decide, so whoever
 * asks is told that rather than that it's done.
 */
export const OfferForm = ({ crib, manager, onOffer }: OfferFormProps) => {
  const [chosen, setChosen] = useState("");
  const [job, setJob] = useState("");
  const [note, setNote] = useState<Note | null>(null);
  const fields = { who: useId(), job: useId() };
  const name = nameIn(crib, manager);
  const could = whoCould(crib, manager);
  const hired = could.find(({ id }) => id === chosen) ?? could.at(0);

  if (hired === undefined) {
    return <p className="hud-card__lede">{whyNobody(crib, manager, name)}</p>;
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const words = job.trim();

    // The words go at once, and come back if the crib turned them down.
    setJob("");
    setNote(null);
    onOffer(manager, hired.id, words).then(
      () => setNote({ tone: "offered", text: `Offered. ${name} and ${hired.name} each decide.` }),
      () => {
        setJob((typed) => (typed === "" ? words : typed));
        setNote({ tone: "failed", text: "That offer didn't save. Try again." });
      },
    );
  };

  return (
    <form
      aria-label={`Suggest someone to work for ${name}`}
      className="offer-form"
      onSubmit={handleSubmit}
    >
      <Field>
        <FieldLabel htmlFor={fields.who}>{`Who could work for ${name}?`}</FieldLabel>
        <select id={fields.who} onChange={({ target }) => setChosen(target.value)} value={hired.id}>
          {could.map((critter) => (
            <option key={critter.id} value={critter.id}>
              {critter.name}
            </option>
          ))}
        </select>
      </Field>
      <Field>
        <FieldLabel htmlFor={fields.job}>What would it do?</FieldLabel>
        <textarea
          id={fields.job}
          maxLength={hireSettings.jobLength}
          onChange={({ target }) => {
            setJob(target.value);
            setNote(null);
          }}
          placeholder="Look after the bills and the post"
          rows={2}
          value={job}
        />
      </Field>
      <Button disabled={job.trim() === ""} type="submit">
        Offer the job
      </Button>
      <p aria-live="polite" className="offer-form__note" data-tone={note?.tone}>
        {note?.text ?? "Both have to agree. Each asks its own agent."}
      </p>
    </form>
  );
};
