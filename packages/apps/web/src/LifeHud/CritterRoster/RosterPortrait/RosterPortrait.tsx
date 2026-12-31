import { statusLabelOf, statusToneOf } from "@punktown/core/domain";
import { ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@punktown/core/ui/components/tooltip";
import { CritterPortrait } from "@punktown/core/ui/critters/CritterPortrait";
import { type NeedKind, needSpecs } from "@punktown/crib";

import type { Critter } from "../../../critters/critter";
import { findUnmetNeed } from "../../../critters/needs/needViews";
import { NeedIcon } from "../../NeedIcon";
import { CrownIcon } from "./CrownIcon";

import "./rosterPortrait.css";

type RosterPortraitProps = {
  readonly critter: Critter;
  /** How many critters work under it, when it heads a team; `null` when it doesn't. */
  readonly under: number | null;
};

/**
 * What a portrait says after its critter's name: the team it heads, its status
 * or what its agent is doing, then any need running low.
 */
const describePortrait = (
  critter: Critter,
  under: number | null,
  unmet: NeedKind | null,
): readonly string[] =>
  [
    under === null ? null : `Heads a team of ${under}`,
    statusLabelOf(critter),
    unmet === null ? null : needSpecs[unmet].lowMood,
  ].filter((part) => part !== null);

/**
 * One critter in the roster. What it wears at its corners says how it is
 * without choosing it: a dot for its status, a thought bubble once it runs low
 * on a need, and a crown when it heads a team.
 */
export const RosterPortrait = ({ critter, under }: RosterPortraitProps) => {
  const unmet = findUnmetNeed(critter.needs);
  const details = describePortrait(critter, under, unmet);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <ToggleGroupItem
            aria-label={[critter.name, ...details.map((part) => part.toLowerCase())].join(", ")}
            className="critter-portrait"
            data-species={critter.species}
            data-status={statusToneOf(critter)}
            value={critter.id}
          />
        }
      >
        <CritterPortrait species={critter.species} />
        <span aria-hidden="true" className="critter-portrait__status" />
        {under !== null && (
          <span aria-hidden="true" className="critter-portrait__head">
            <CrownIcon />
          </span>
        )}
        {unmet !== null && (
          <span aria-hidden="true" className="critter-portrait__need" data-need={unmet}>
            <NeedIcon kind={unmet} />
          </span>
        )}
      </TooltipTrigger>
      <TooltipContent>{[critter.name, ...details].join(" · ")}</TooltipContent>
    </Tooltip>
  );
};
