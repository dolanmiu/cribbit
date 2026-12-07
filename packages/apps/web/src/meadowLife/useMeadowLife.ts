import { useEffect, useState } from "react";

import type { StoredNeeds } from "@cribbit/models";

import type { InhabitedCrib, SetClock } from "../crib/cribSnapshot";
import { householdAt, minuteAt } from "../crib/householdAt";
import {
  type ClockSpeed,
  type MeadowLife,
  millisecondsPerMinute,
  passMeadowMinute,
} from "./meadowLife";

/** The living meadow plus the speed control that drives it. */
export type MeadowLifeControls = MeadowLife & {
  speed: ClockSpeed;
  setSpeed: (speed: ClockSpeed) => void;
};

/** The meadow as the stored crib says it stands at `nowMs`. */
function lifeAt(crib: InhabitedCrib, nowMs: number): MeadowLife {
  const minute = minuteAt(crib.clock, nowMs);

  return { minute, critters: householdAt(crib, minute) };
}

/** Lives through every minute up to `target`, which may be several after a slow tick. */
function catchUp(life: MeadowLife, target: number): MeadowLife {
  let caughtUp = life;

  while (caughtUp.minute < target) {
    caughtUp = passMeadowMinute(caughtUp);
  }

  return caughtUp;
}

function needsOf(life: MeadowLife): Record<string, StoredNeeds> {
  return Object.fromEntries(
    life.critters.map((critter) => [critter.id, { ...critter.needs, minute: life.minute }]),
  );
}

/**
 * Runs the crib's shared clock and lets each critter live through every minute
 * of it. Whenever the stored crib changes, the meadow is worked out afresh from
 * it, so every player sees the same time and the same needs; between changes
 * it steps on locally, catching up to the shared clock on each tick.
 *
 * Changing speed writes the clock and every critter's needs as they stand, and
 * takes effect when the crib comes back with it, for everyone at once.
 */
export function useMeadowLife(crib: InhabitedCrib, setClock: SetClock): MeadowLifeControls {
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
    setSpeed: (speed) => setClock({ minute: life.minute, speed }, needsOf(life)),
  };
}
