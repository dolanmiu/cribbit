import type { ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";

import type { ClockSpeed } from "../../meadowLife/meadowLife";
import { FastIcon, MoonIcon, PauseIcon, PlayIcon, SunIcon } from "../HudIcon";

const speedOptions: readonly { value: ClockSpeed; label: string; icon: ReactNode }[] = [
  { value: "pause", label: "Pause", icon: <PauseIcon /> },
  { value: "play", label: "Play", icon: <PlayIcon /> },
  { value: "fast", label: "Fast forward", icon: <FastIcon /> },
];

const minutesPerDay = 24 * 60;
const sunrise = 6 * 60;
const sunset = 19 * 60;

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h12",
  timeZone: "UTC",
});

type MeadowClockProps = {
  /** Meadow minutes since midnight on day one. */
  minute: number;
  speed: ClockSpeed;
  onSpeedChange: (speed: ClockSpeed) => void;
};

/**
 * A life-sim clock for the meadow. It reads time from the meadow's life rather
 * than keeping its own, so its speed controls also set the pace of every
 * critter's needs.
 */
export const MeadowClock = ({ minute, speed, onSpeedChange }: MeadowClockProps) => {
  const handleSpeedChange = (value: string[]) => {
    const nextSpeed = speedOptions.find((option) => option.value === value[0]);

    // Pressing the active speed again would leave the clock with no speed at all.
    if (nextSpeed) {
      onSpeedChange(nextSpeed.value);
    }
  };

  const day = Math.floor(minute / minutesPerDay) + 1;
  const minuteOfDay = minute % minutesPerDay;
  const isDaytime = minuteOfDay >= sunrise && minuteOfDay < sunset;
  const time = timeFormat.format(minuteOfDay * 60_000);

  return (
    <div className="meadow-clock" data-paused={speed === "pause"}>
      <p className="meadow-clock__time">
        {isDaytime ? <SunIcon /> : <MoonIcon />}
        <span>
          Day {day} · {time}
        </span>
      </p>

      <ToggleGroup
        aria-label="Clock speed"
        className="speed-toggle"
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
                  className="speed-toggle__item"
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
    </div>
  );
};
