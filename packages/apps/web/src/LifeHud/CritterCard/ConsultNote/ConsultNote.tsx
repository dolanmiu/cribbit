import { useId } from "react";

import { isWaitedOn, type StoredConsult } from "@punktown/crib";

import type { InhabitedCrib } from "../../../crib/cribSnapshot";

import "./consultNote.css";

type ConsultNoteProps = {
  readonly critterId: string;
  readonly crib: Pick<InhabitedCrib, "critters" | "consults">;
};

/** How long after it's asked a question stays on the card, long enough to come back and read. */
const shownForMs = 60 * 60_000;

/** The latest question `critterId` asked or was asked, while it's still fresh at `nowMs`. */
const latestOf = (
  consults: readonly StoredConsult[],
  critterId: string,
  nowMs: number,
): StoredConsult | undefined =>
  consults
    .filter(
      ({ from, to, askedAtMs }) =>
        (from === critterId || to === critterId) && nowMs - askedAtMs < shownForMs,
    )
    .sort((a, b) => b.askedAtMs - a.askedAtMs)[0];

/** What became of a question without an answer, as `asked` was asked it. */
const withoutAnswer = (consult: StoredConsult, asked: string): string =>
  isWaitedOn(consult, Date.now()) ? `${asked} is thinking about it.` : `${asked} didn't answer.`;

/**
 * What a critter last asked another, or was asked, with the whole of the
 * answer. The meadow shows the two of them talking, but a bubble is small and
 * soon gone, and what one agent tells another shapes the work, so whoever
 * looks in on either can read it here.
 */
export const ConsultNote = ({ critterId, crib }: ConsultNoteProps) => {
  const titleId = useId();
  const consult = latestOf(crib.consults, critterId, Date.now());

  if (consult === undefined) {
    return null;
  }

  const nameOf = (id: string): string =>
    crib.critters.find((critter) => critter.id === id)?.name ?? "A critter who has left";
  const asked = nameOf(consult.to);

  return (
    <section aria-labelledby={titleId} className="consult-note">
      <h3 className="consult-note__title" id={titleId}>
        {consult.from === critterId ? `Asked ${asked}` : `${nameOf(consult.from)} asked`}
      </h3>
      <p className="consult-note__question">{consult.question}</p>
      {consult.answer === null ? (
        <p className="consult-note__waiting">{withoutAnswer(consult, asked)}</p>
      ) : (
        <div
          aria-label={`What ${asked} said`}
          className="consult-note__answer"
          role="region"
          // A long answer scrolls, so it must be reachable by keyboard.
          tabIndex={0}
        >
          {consult.answer}
        </div>
      )}
    </section>
  );
};
