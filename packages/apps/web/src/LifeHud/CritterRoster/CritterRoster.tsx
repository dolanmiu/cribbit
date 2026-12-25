import { useEffect, useRef } from "react";

import { statusLabelOf, statusToneOf } from "@cribbit/core/domain";
import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";
import { CritterPortrait } from "@cribbit/core/ui/critters/CritterPortrait";
import { type NeedKind, needSpecs } from "@cribbit/crib";

import type { Critter, Household } from "../../critters/critter";
import { findUnmetNeed } from "../../critters/needs/needViews";
import { NeedIcon } from "../NeedIcon";

import "./critterRoster.css";

type CritterRosterProps = {
  critters: Household;
  selected: Critter;
  onSelect: (id: string) => void;
};

/**
 * What a portrait says after its critter's name: its status, or what its agent
 * is doing, then any need running low.
 */
const describePortrait = (critter: Critter, unmet: NeedKind | null): readonly string[] => {
  const status = statusLabelOf(critter);

  return unmet === null ? [status] : [status, needSpecs[unmet].lowMood];
};

/**
 * The household strip: who is home, with the selected critter's current task
 * beside the portraits, the way a life-sim keeps its active character in view.
 * A portrait raises a thought bubble when its critter runs low on a need, so the
 * household can be read without selecting each critter in turn. The tray owns
 * the selection, because the needs card follows it too.
 */
export const CritterRoster = ({ critters, selected, onSelect }: CritterRosterProps) => {
  const selectedStatus = statusLabelOf(selected);
  const roster = useRef<HTMLDivElement>(null);

  // Whoever's picked elsewhere, in the meadow or the org chart, may be out of sight along a full strip.
  useEffect(() => {
    roster.current
      ?.querySelector('[aria-pressed="true"]')
      ?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, [selected.id]);

  const handleValueChange = (value: string[]) => {
    // Pressing the selected portrait again empties the group, but means that critter all the same.
    onSelect(value[0] ?? selected.id);
  };

  return (
    <div className="life-hud__household">
      <ToggleGroup
        aria-label="Critters"
        className="critter-roster"
        onValueChange={handleValueChange}
        ref={roster}
        value={[selected.id]}
      >
        {critters.map((critter) => {
          const unmet = findUnmetNeed(critter.needs);
          const details = describePortrait(critter, unmet);

          return (
            <Tooltip key={critter.id}>
              <TooltipTrigger
                render={
                  <ToggleGroupItem
                    aria-label={[critter.name, ...details.map((part) => part.toLowerCase())].join(
                      ", ",
                    )}
                    className="critter-portrait"
                    data-species={critter.species}
                    data-status={statusToneOf(critter)}
                    value={critter.id}
                  />
                }
              >
                <CritterPortrait species={critter.species} />
                <span aria-hidden="true" className="critter-portrait__status" />
                {unmet !== null && (
                  <span aria-hidden="true" className="critter-portrait__need" data-need={unmet}>
                    <NeedIcon kind={unmet} />
                  </span>
                )}
              </TooltipTrigger>
              <TooltipContent>{[critter.name, ...details].join(" · ")}</TooltipContent>
            </Tooltip>
          );
        })}
      </ToggleGroup>

      <div className="critter-caption">
        <p className="critter-caption__name">
          <span className="critter-caption__who">{selected.name}</span>
          <span className="critter-caption__status" data-status={statusToneOf(selected)}>
            {selectedStatus}
          </span>
        </p>
        <p className="critter-caption__task">{selected.task}</p>
      </div>
    </div>
  );
};
