/** One heartbeat on its way: when it was sent, when it landed, and the stamp last seen for it. */
type Beat = {
  readonly sentMs: number;
  readonly landedMs: number | null;
  readonly seenMs: number | null;
};

/** How far this computer's clock is from the server's, as its heartbeats show it. */
export type ClockDrift = {
  /** The server's time less this computer's, in milliseconds; 0 until a beat is measured. */
  readonly offsetMs: () => number;
  /** A beat that stamps the server's time is sent, at `atMs` on this computer's clock. */
  readonly sent: (atMs: number) => void;
  /** That beat's write has landed, at `atMs` on this computer's clock. */
  readonly landed: (atMs: number) => void;
  /** That beat's write was refused, so the crib goes back to the last stamp. */
  readonly failed: () => void;
  /** The runner's own heartbeat as the crib shows it now. */
  readonly saw: (heartbeatAtMs: number | null) => void;
};

/**
 * Measures how far this computer's clock is from the server's. Whether a
 * runner is live is judged from the server's stamps, so a computer whose
 * clock runs ahead counts others gone too soon and tries claims the rules
 * refuse, and one behind counts a runner that's gone live for too long.
 *
 * Each of the runner's own heartbeats is stamped with the server's time.
 * Firestore shows a stamp still on its way as this computer's time, then the
 * server's once the write lands, so a beat is measured once it has landed,
 * from the last stamp seen for it: the server's time less this computer's
 * halfway through the write. A beat the rules refused measures nothing, since
 * the crib goes back to the last stamp.
 */
export const measureClockDrift = (): ClockDrift => {
  let beat: Beat | null = null;
  let lastSeenMs: number | null = null;
  let offsetMs = 0;

  const measure = (): void => {
    if (beat?.landedMs != null && beat.seenMs !== null) {
      offsetMs = Math.round(beat.seenMs - (beat.sentMs + beat.landedMs) / 2);
    }
  };

  return {
    offsetMs: () => offsetMs,
    sent: (atMs) => {
      beat = { sentMs: atMs, landedMs: null, seenMs: null };
    },
    landed: (atMs) => {
      beat = beat === null ? null : { ...beat, landedMs: atMs };
      measure();
    },
    failed: () => {
      beat = null;
    },
    saw: (heartbeatAtMs) => {
      if (heartbeatAtMs === null || heartbeatAtMs === lastSeenMs) {
        return;
      }

      lastSeenMs = heartbeatAtMs;
      beat = beat === null ? null : { ...beat, seenMs: heartbeatAtMs };
      measure();
    },
  };
};
