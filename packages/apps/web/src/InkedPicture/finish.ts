/** How carefully the picture is drawn: what it costs, against how it looks. */
export type Finish = {
  /** Samples to a pixel, which smooth the edges of things. */
  readonly samples: number;
  /** How much of the screen's own sharpness the scene is drawn at before it's inked. */
  readonly sharpness: number;
  /** Whether the sea mirrors the island. */
  readonly mirrors: boolean;
};

/** From the best down, each giving up what's missed least for what it saves. */
export const finishes: readonly Finish[] = [
  { samples: 4, sharpness: 1, mirrors: true },
  { samples: 0, sharpness: 1, mirrors: true },
  { samples: 0, sharpness: 0.7, mirrors: false },
];

/** How drawing has gone lately: the finish in use, and the frames timed since it was last judged. */
export type Pace = {
  readonly finish: number;
  readonly frames: number;
  readonly seconds: number;
};

/** The first moments go on preparing shaders, so they say nothing of how fast it draws. */
const settling = -1.5;

/** How long it's timed for before it's judged. */
const timedFor = 1.5;

/** Slower than this many frames a second, the camera drags behind the hand. */
const slowest = 26;

/** A gap this long is a tab left and come back to, not a slow frame. */
const away = 1;

export const freshPace: Pace = { finish: 0, frames: 0, seconds: settling };

/**
 * The pace after another frame. A computer that can't keep up gets the next
 * finish down, so the meadow still turns smoothly in the hand without a
 * graphics card. It never goes back up, since it would only be slow again.
 */
export const pacedBy = (pace: Pace, delta: number): Pace => {
  if (delta > away) {
    return { ...pace, frames: 0, seconds: settling };
  }

  const seconds = pace.seconds + delta;
  const frames = seconds > 0 ? pace.frames + 1 : 0;

  if (seconds < timedFor) {
    return { ...pace, frames, seconds };
  }

  const keepsUp = frames / seconds >= slowest;

  return {
    finish: keepsUp ? pace.finish : Math.min(pace.finish + 1, finishes.length - 1),
    frames: 0,
    seconds: keepsUp ? 0 : settling,
  };
};
