import { useEffect, useState } from "react";

import { millisecondsPerMinute, minuteAt } from "@cribbit/crib";

import type { InhabitedCrib, SetClock } from "../crib/cribSnapshot";
import { householdAt } from "../crib/householdAt";
import { type ClockSpeed, type MeadowLife, passMeadowMinute } from "./meadowLife";

/** The living meadow plus the speed control that drives it. */
export type MeadowLifeControls = MeadowLife & {
  speed: ClockSpeed;
  setSpeed: (speed: ClockSpeed) => void;
};

/** The meadow as the stored crib says it stands at `nowMs`. */
const lifeAt = (crib: InhabitedCrib, nowMs: number): MeadowLife => {
  const minute = minuteAt(crib.clock, nowMs);

  return { minute, critters: householdAt(crib, minute) };
};

/** Lives through every minute up to `target`, which may be several after a slow tick. */
const catchUp = (life: MeadowLife, target: number): MeadowLife => {
  let caughtUp = life;

  while (caughtUp.minute < target) {
    caughtUp = passMeadowMinute(caughtUp);
  }

  return caughtUp;
};

/**
 * Runs the crib's shared clock and lets each critter live through every minute
 * of it. Whenever the stored crib changes, the meadow is worked out afresh from
 * it, so every player sees the same time and the same needs; between changes
 * it steps on locally, catching up to the shared clock on each tick.
 *
 * Changing speed writes the clock, counting on from the minute it reads now,
 * and takes effect when the crib comes back with it, for everyone at once.
 * When nobody is running the crib, its clock stops, and so does this one.
 */
export const useMeadowLife = (crib: InhabitedCrib, setClock: SetClock): MeadowLifeControls => {
  const [tracked, setTracked] = useState(() => ({ crib, life: lifeAt(crib, Date.now()) }));
  let { life } = tracked;

  if (tracked.crib !== crib) {
    life = lifeAt(crib, Date.now());
    setTracked({ crib, life });
  }

  const { clock } = crib;

  useEffect(() => {
    const interval = millisecondsPerMinute[clock.speed];

    if (interval === null) {
      return;
    }

    const timer = window.setInterval(() => {
      setTracked((current) => ({
        ...current,
        life: catchUp(current.life, minuteAt(clock, Date.now())),
      }));
    }, interval);

    return () => window.clearInterval(timer);
  }, [clock]);

  return {
    ...life,
    speed: clock.speed,
    setSpeed: (speed) => setClock({ minute: life.minute, speed }),
  };
};
