import type { ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@punktown/core/ui/components/tooltip";

import type { ClockSpeed } from "../../meadowLife/meadowLife";
import { PauseIcon, PlayIcon } from "../HudIcon";

const speedOptions: readonly { value: ClockSpeed; label: string; icon: ReactNode }[] = [
  { value: "pause", label: "Pause", icon: <PauseIcon /> },
  { value: "play", label: "Play", icon: <PlayIcon /> },
];

type PlayPauseProps = {
  speed: ClockSpeed;
  onSpeedChange: (speed: ClockSpeed) => void;
};

/**
 * Pauses the crib's life, or plays it: critters' needs, and the breaks they
 * take for them, hold still while it's paused, for everyone in the crib. The
 * time of day isn't the crib's to set, since the meadow's light follows its
 * owner's own clock, and nothing makes an agent work faster, so these are the
 * only two speeds there are.
 */
export const PlayPause = ({ speed, onSpeedChange }: PlayPauseProps) => {
  const handleSpeedChange = (value: string[]) => {
    const nextSpeed = speedOptions.find((option) => option.value === value[0]);

    // Pressing the active speed again would leave the crib with no speed at all.
    if (nextSpeed) {
      onSpeedChange(nextSpeed.value);
    }
  };

  return (
    <ToggleGroup
      aria-label="Pause or play the meadow"
      className="hud-segments"
      onValueChange={handleSpeedChange}
      spacing={0}
      value={[speed]}
    >
      {speedOptions.map((option) => (
        <Tooltip key={option.value}>
          <TooltipTrigger
            render={
              <ToggleGroupItem
                aria-label={option.label}
                className="hud-segment play-pause__item"
                value={option.value}
              />
            }
          >
            {option.icon}
          </TooltipTrigger>
          <TooltipContent>{option.label}</TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  );
};
