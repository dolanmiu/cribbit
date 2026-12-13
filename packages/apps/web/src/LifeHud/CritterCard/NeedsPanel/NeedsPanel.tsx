import { needOrder } from "@cribbit/crib";

import type { Critter } from "../../../critters/critter";
import { describeMood } from "../../../critters/needs/needViews";
import { NeedMeter } from "./NeedMeter/NeedMeter";

import "./needsPanel.css";

/**
 * The selected critter's needs, life-sim style: how it feels, then a bar for
 * each need, so how the household is doing reads at a glance.
 */
export const NeedsPanel = ({ critter }: { critter: Critter }) => {
  const { levels, tending } = critter.needs;

  return (
    <>
      <p className="critter-card__lede">{describeMood(critter.needs, critter.cooking)}</p>
      <ul className="needs-panel__list">
        {needOrder.map((kind) => (
          <NeedMeter key={kind} kind={kind} level={levels[kind]} refilling={kind === tending} />
        ))}
      </ul>
    </>
  );
};
