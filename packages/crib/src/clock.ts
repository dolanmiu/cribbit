import { type ClockSpeed, runnerSettings } from "@punktown/models";

import type { SharedClock } from "./runningCrib";

/**
 * Real milliseconds per minute of the crib's life at each speed; a paused clock
 * schedules nothing. Every runner and every player reads the clock through this
 * one table, so they all agree on the minute.
 */
export const millisecondsPerMinute: Readonly<Record<ClockSpeed, number | null>> = {
  pause: null,
  play: 1000,
};

/** The real moment the clock stops unless someone keeps it running before then. */
export const clockStopsAt = (clock: SharedClock): number => {
  return clock.keptAtMs + runnerSettings.clockLapseSeconds * 1000;
};

/**
 * The minute the shared clock reads at `nowMs`. It stops where the clock
 * lapsed, so a crib nobody is running waits where it was left.
 */
export const minuteAt = (clock: SharedClock, nowMs: number): number => {
  const perMinute = millisecondsPerMinute[clock.speed];

  if (perMinute === null) {
    return clock.minute;
  }

  const ranUntil = Math.min(nowMs, clockStopsAt(clock));

  return clock.minute + Math.max(0, Math.floor((ranUntil - clock.setAtMs) / perMinute));
};
