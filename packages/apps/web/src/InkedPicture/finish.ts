/** How carefully the picture is drawn: what it costs, against how it looks. */
export type Finish = {
  /** Samples to a pixel, which smooth the edges of things. */
  readonly samples: number;
  /** How much of the screen's own sharpness it's drawn at. */
  readonly sharpness: number;
  /** Whether the sea mirrors the island. */
  readonly mirrors: boolean;
  /** It's drawn once in this many frames, which leaves the page the rest to answer in. */
  readonly drawnEvery: number;
  /** Shadows are cast afresh once in this many drawings. */
  readonly shadowsEvery: number;
};

/** From the best down, each giving up what's missed least for what it saves. */
export const finishes: readonly Finish[] = [
  { samples: 4, sharpness: 1, mirrors: true, drawnEvery: 1, shadowsEvery: 1 },
  { samples: 0, sharpness: 1, mirrors: true, drawnEvery: 1, shadowsEvery: 1 },
  { samples: 0, sharpness: 0.75, mirrors: false, drawnEvery: 1, shadowsEvery: 4 },
  { samples: 0, sharpness: 0.5, mirrors: false, drawnEvery: 2, shadowsEvery: 8 },
];

const plainest = finishes.length - 1;

/** How drawing has gone lately: the finish in use, and the frames timed since it was last judged. */
export type Pace = {
  readonly finish: number;
  readonly frames: number;
  readonly seconds: number;
  /** Whether the last frame was a long one, which might be a tab come back to. */
  readonly stalled: boolean;
};

/** The first moments go on preparing shaders, so they say nothing of how fast it draws. */
const settling = -1.5;

/** How long it's timed for before it's judged. */
const timedFor = 1.5;

/** Slower than this many frames a second, the camera drags behind the hand. */
const slowest = 26;

/** A frame this long is either a tab left and come back to, or a computer far out of its depth. */
const long = 1;

/** What browsers call drawing with the processor, for want of a graphics card. */
const inSoftware = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/**
 * The pace to start at on what the browser says it draws with. Without a
 * graphics card the best finish takes seconds a frame, so there's no use
 * waiting to find out.
 */
export const openingPace = (renderer: string): Pace => {
  return {
    finish: inSoftware.test(renderer) ? plainest : 0,
    frames: 0,
    seconds: settling,
    stalled: false,
  };
};

const judged = (pace: Pace, keepsUp: boolean): Pace => {
  return {
    finish: keepsUp ? pace.finish : Math.min(pace.finish + 1, plainest),
    frames: 0,
    seconds: keepsUp ? 0 : settling,
    stalled: false,
  };
};

/**
 * The pace after another frame. A computer that can't keep up gets the next
 * finish down, so the meadow still turns smoothly in the hand. It never goes
 * back up, since it would only be slow again. One long frame is a tab come
 * back to, but two running are a computer that needs an easier finish now.
 */
export const pacedBy = (pace: Pace, delta: number): Pace => {
  if (delta > long) {
    return pace.stalled
      ? judged(pace, false)
      : { ...pace, frames: 0, seconds: settling, stalled: true };
  }

  const seconds = pace.seconds + delta;
  const frames = seconds > 0 ? pace.frames + 1 : 0;

  return seconds < timedFor
    ? { ...pace, frames, seconds, stalled: false }
    : judged(pace, frames / seconds >= slowest);
};
