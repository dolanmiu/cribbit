import { useEffect, useState } from "react";

import type { Household } from "../critters/critter";
import {
  type ClockSpeed,
  type MeadowLife,
  millisecondsPerMinute,
  openMeadow,
  passMeadowMinute,
} from "./meadowLife";

/** The living meadow plus the speed control that drives it. */
export type MeadowLifeControls = MeadowLife & {
  speed: ClockSpeed;
  setSpeed: (speed: ClockSpeed) => void;
};

/**
 * Runs the meadow clock at the chosen speed and lets each critter live through
 * every minute of it. The clock and the needs share this one timer, so the HUD
 * can never show a paused clock over critters that are still getting hungry.
 */
export function useMeadowLife(household: Household): MeadowLifeControls {
  const [speed, setSpeed] = useState<ClockSpeed>("play");
  const [life, setLife] = useState(() => openMeadow(household));

  useEffect(() => {
    const interval = millisecondsPerMinute[speed];

    if (interval === null) {
      return;
    }

    const timer = window.setInterval(() => {
      setLife(passMeadowMinute);
    }, interval);

    return () => window.clearInterval(timer);
  }, [speed]);

  return { ...life, speed, setSpeed };
}
