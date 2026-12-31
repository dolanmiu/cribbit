import { Fragment, useEffect, useRef } from "react";

import { statusLabelOf, statusToneOf } from "@punktown/core/domain";
import { ToggleGroup } from "@punktown/core/ui/components/toggle-group";

import type { Critter, Household } from "../../critters/critter";
import { RosterPortrait } from "./RosterPortrait/RosterPortrait";
import type { TeamHeads } from "./teamHeads";

import "./critterRoster.css";

type CritterRosterProps = {
  /** The household, with whoever heads a team in front (`headsFirst`). */
  critters: Household;
  heads: TeamHeads;
  selected: Critter;
  onSelect: (id: string) => void;
};

/**
 * The household strip: who is home, with the selected critter's current task
 * beside the portraits, the way a life-sim keeps its active character in view.
 * A portrait raises a thought bubble when its critter runs low on a need, so the
 * household can be read without selecting each critter in turn. Whoever heads a
 * team comes first and wears a crown, with a rule before everyone else, since
 * that's who to give something big to. The tray owns the selection, because the
 * needs card follows it too.
 */
export const CritterRoster = ({ critters, heads, selected, onSelect }: CritterRosterProps) => {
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
        {critters.map((critter, index) => (
          <Fragment key={critter.id}>
            {index > 0 && index === heads.size && (
              <span aria-hidden="true" className="critter-roster__rule" />
            )}
            <RosterPortrait critter={critter} under={heads.get(critter.id) ?? null} />
          </Fragment>
        ))}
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
