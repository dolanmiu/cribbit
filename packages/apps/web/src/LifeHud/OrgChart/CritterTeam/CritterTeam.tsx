import { useId } from "react";

import { type HireStanding, hireStanding } from "@punktown/crib";

import type { CritterHires, InhabitedCrib } from "../../../crib/cribSnapshot";
import { HireList } from "./HireList/HireList";
import { nameIn } from "./hireWords";
import { OfferForm } from "./OfferForm/OfferForm";

import "./critterTeam.css";

type CritterTeamProps = {
  readonly crib: InhabitedCrib;
  /** The critter picked in the chart. */
  readonly critterId: string;
  readonly hires: CritterHires;
};

/** Its real team comes first, and what's on offer next to the form that offered it. */
const order: Readonly<Record<HireStanding, number>> = { hired: 0, offered: 1, refused: 2 };

/**
 * The critter picked in the chart, beside it: who it works for and who works
 * for it, with every job in its own words, which the chart has no room for,
 * and the way to suggest it someone else.
 */
export const CritterTeam = ({ crib, critterId, hires }: CritterTeamProps) => {
  const titleId = useId();
  const name = nameIn(crib, critterId);
  const inOrder = [...crib.hires].sort(
    (a, b) => order[hireStanding(a)] - order[hireStanding(b)] || a.offeredAtMs - b.offeredAtMs,
  );
  const jobs = inOrder.filter(({ hired }) => hired === critterId);
  const team = inOrder.filter(({ manager }) => manager === critterId);

  return (
    <section aria-labelledby={titleId} className="critter-team">
      <h3 id={titleId}>{name}</h3>
      {jobs.length + team.length === 0 && (
        <p className="hud-card__lede">{`${name} has no manager and no team.`}</p>
      )}
      <HireList
        crib={crib}
        hires={jobs}
        names="manager"
        onEnd={({ manager, hired }) => hires.end(manager, hired)}
        title="Works for"
      />
      <HireList
        crib={crib}
        hires={team}
        names="hired"
        onEnd={({ manager, hired }) => hires.end(manager, hired)}
        title="Manages"
      />
      <OfferForm crib={crib} key={critterId} manager={critterId} onOffer={hires.offer} />
    </section>
  );
};
