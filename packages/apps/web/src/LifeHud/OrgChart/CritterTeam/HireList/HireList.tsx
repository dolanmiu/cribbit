import { useId } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { type HireStanding, hireStanding, type StoredHire, workBetween } from "@punktown/crib";

import type { InhabitedCrib } from "../../../../crib/cribSnapshot";
import { hireWords, nameIn } from "../hireWords";

import "./hireList.css";

type HireListProps = {
  readonly title: string;
  readonly crib: Pick<InhabitedCrib, "critters" | "runners" | "tasks">;
  readonly hires: readonly StoredHire[];
  /** Which end of each hire to name: the one the list isn't about. */
  readonly names: "manager" | "hired";
  readonly onEnd: (hire: StoredHire) => void;
};

/** What ending a hire is called, by where it stands. */
const endWords: Readonly<Record<HireStanding, string>> = {
  hired: "End",
  offered: "Take back",
  refused: "Clear",
};

/**
 * The jobs a critter has, or has given out, with what each is for, the work
 * going down it now, and what an offer is waiting on or why it was turned down. Anyone in the crib can
 * end one, since the household is everybody's.
 */
export const HireList = ({ title, crib, hires, names, onEnd }: HireListProps) => {
  const titleId = useId();

  if (hires.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby={titleId} className="hire-list">
      <h4 id={titleId}>{title}</h4>
      <ul aria-labelledby={titleId}>
        {hires.map((hire) => {
          const name = nameIn(crib, hire[names]);
          const standing = hireStanding(hire);
          const words = hireWords(crib, hire, Date.now());
          const end = endWords[standing];

          return (
            <li key={`${hire.manager} ${hire.hired}`}>
              <span className="hire-list__name">{name}</span>
              <Button
                aria-label={`${end}: ${nameIn(crib, hire.hired)} working for ${nameIn(crib, hire.manager)}`}
                className="hire-list__end"
                onClick={() => onEnd(hire)}
                size="sm"
                variant="outline"
              >
                {end}
              </Button>
              <p className="hire-list__job">{hire.job}</p>
              {workBetween(crib, hire.manager, hire.hired).map(({ id, title }) => (
                <p className="hire-list__now" key={id}>{`Now: ${title}`}</p>
              ))}
              {words !== null && (
                <p className="hire-list__words" data-standing={standing}>
                  {words}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
};
