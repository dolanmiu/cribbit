import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";

import { type Critter, critterStatusLabels, type Household } from "../../critters/critter";
import { CritterPortrait } from "./CritterPortrait/CritterPortrait";

import "./critterRoster.css";

type CritterRosterProps = {
  critters: Household;
  selected: Critter;
  onSelect: (id: string) => void;
};

/**
 * The household strip: who is home, with the selected critter's current task
 * beside the portraits, the way a life-sim keeps its active character in view.
 * The tray owns the selection, because the needs card follows it too.
 */
export function CritterRoster({ critters, selected, onSelect }: CritterRosterProps) {
  const selectedStatus = critterStatusLabels[selected.status];

  function handleValueChange(value: string[]) {
    const [id] = value;

    // Pressing the selected portrait again would empty the group; keep someone in view.
    if (id !== undefined) {
      onSelect(id);
    }
  }

  return (
    <div className="life-hud__household">
      <ToggleGroup
        aria-label="Critters"
        className="critter-roster"
        onValueChange={handleValueChange}
        value={[selected.id]}
      >
        {critters.map((critter) => {
          const status = critterStatusLabels[critter.status];

          return (
            <Tooltip key={critter.id}>
              <TooltipTrigger
                render={
                  <ToggleGroupItem
                    aria-label={`${critter.name}, ${status.toLowerCase()}`}
                    className="critter-portrait"
                    data-species={critter.species}
                    data-status={critter.status}
                    value={critter.id}
                  />
                }
              >
                <CritterPortrait species={critter.species} />
                <span aria-hidden="true" className="critter-portrait__status" />
              </TooltipTrigger>
              <TooltipContent>
                {critter.name} · {status}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </ToggleGroup>

      <div className="critter-caption">
        <p className="critter-caption__name">
          {selected.name}
          <span className="critter-caption__status" data-status={selected.status}>
            {selectedStatus}
          </span>
        </p>
        <p className="critter-caption__task">{selected.task}</p>
      </div>
    </div>
  );
}
