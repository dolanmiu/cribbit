import { useId } from "react";

import type { Critter } from "../../critters/critter";
import { needOrder } from "../../critters/needs/needs";
import { describeMood } from "../../critters/needs/needViews";
import { NeedMeter } from "./NeedMeter/NeedMeter";

import "./needsCard.css";

/**
 * The selected critter's needs, raised out of the tray over the household while
 * Live is the mode, as the build palette is over the modes in Build. The tray
 * keeps one shape, and the bars sit right above the portrait they belong to.
 */
export function NeedsCard({ critter }: { critter: Critter }) {
  const titleId = useId();
  const { levels, tending } = critter.needs;

  return (
    <section aria-labelledby={titleId} className="needs-card">
      <header className="needs-card__header">
        <h2 className="needs-card__title" id={titleId}>
          {`${critter.name}'s needs`}
        </h2>
        <p className="needs-card__mood">{describeMood(critter.needs)}</p>
      </header>

      <ul className="needs-card__list">
        {needOrder.map((kind) => (
          <NeedMeter key={kind} kind={kind} level={levels[kind]} refilling={kind === tending} />
        ))}
      </ul>
    </section>
  );
}
