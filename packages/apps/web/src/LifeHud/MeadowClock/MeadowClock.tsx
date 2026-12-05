import { type ReactNode, useEffect, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cribbit/core/ui/components/tooltip";

import { FastIcon, MoonIcon, PauseIcon, PlayIcon, SunIcon } from "../HudIcon";

type ClockSpeed = "pause" | "play" | "fast";

const speedOptions: readonly { value: ClockSpeed; label: string; icon: ReactNode }[] = [
  { value: "pause", label: "Pause", icon: <PauseIcon /> },
  { value: "play", label: "Play", icon: <PlayIcon /> },
  { value: "fast", label: "Fast forward", icon: <FastIcon /> },
];

/** Real milliseconds per meadow minute; a paused clock schedules nothing. */
const millisecondsPerMinute: Record<ClockSpeed, number | null> = {
  pause: null,
  play: 1000,
  fast: 250,
};

const minutesPerDay = 24 * 60;
const startingMinute = 9 * 60 + 40;
const sunrise = 6 * 60;
const sunset = 19 * 60;

const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h12",
  timeZone: "UTC",
});

/**
 * A life-sim clock for the meadow. It only keeps sample time for now, but its
 * speed controls behave for real so the HUD feels alive rather than painted on.
 */
export function MeadowClock() {
  const [speed, setSpeed] = useState<ClockSpeed>("play");
  const [elapsedMinutes, setElapsedMinutes] = useState(startingMinute);

  useEffect(() => {
    const interval = millisecondsPerMinute[speed];

    if (interval === null) {
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedMinutes((minutes) => minutes + 1);
    }, interval);

    return () => window.clearInterval(timer);
  }, [speed]);

  function handleSpeedChange(value: string[]) {
    const nextSpeed = speedOptions.find((option) => option.value === value[0]);

    // Pressing the active speed again would leave the clock with no speed at all.
    if (nextSpeed) {
      setSpeed(nextSpeed.value);
    }
  }

  const day = Math.floor(elapsedMinutes / minutesPerDay) + 1;
  const minuteOfDay = elapsedMinutes % minutesPerDay;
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
}
