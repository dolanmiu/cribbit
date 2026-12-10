/**
 * How the meadow is lit at one moment: the sky, which the fog fades into, the
 * field that stretches round the island under it, the soft light that fills
 * every shadow, and the sun's (or, at night, the moon's) light, which casts
 * them.
 */
export type Daylight = {
  readonly sky: string;
  readonly surround: string;
  readonly ambient: string;
  readonly ambientIntensity: number;
  readonly sun: string;
  readonly sunIntensity: number;
};

type Keyframe = Daylight & { readonly hour: number };

const night: Daylight = {
  sky: "#7387ab",
  surround: "#647fa3",
  ambient: "#b3bfec",
  ambientIntensity: 1,
  sun: "#cdd6f6",
  sunIntensity: 0.8,
};

const day: Daylight = {
  sky: "#d7e9e9",
  surround: "#b4d4d8",
  ambient: "#ffffff",
  ambientIntensity: 1.05,
  sun: "#ffffff",
  sunIntensity: 1.8,
};

/**
 * One day's light, hour by hour, eased between: a moonlit blue night that
 * keeps every critter readable, a peach dawn and a rosy, golden dusk around
 * the meadow's usual pastel day. The light only leans warm or cool, since a
 * strong tint muddies the greens; the field round the island carries most of
 * the colour. Sunrise and sunset keep the same hours all year, since the
 * meadow knows its owner's time zone but not where in it they live.
 */
const keyframes: readonly Keyframe[] = [
  { hour: 0, ...night },
  { hour: 4.75, ...night },
  {
    hour: 5.75,
    sky: "#c2c1dc",
    surround: "#a9abcf",
    ambient: "#dedaf0",
    ambientIntensity: 1.05,
    sun: "#f6dcd8",
    sunIntensity: 1.2,
  },
  {
    hour: 6.75,
    sky: "#f6e2d6",
    surround: "#e8cfc4",
    ambient: "#fff0e6",
    ambientIntensity: 1.05,
    sun: "#ffdcc6",
    sunIntensity: 1.5,
  },
  { hour: 8, ...day },
  { hour: 17, ...day },
  {
    hour: 18.5,
    sky: "#f5e3cf",
    surround: "#e7d2bd",
    ambient: "#fff1e2",
    ambientIntensity: 1.05,
    sun: "#ffdcbc",
    sunIntensity: 1.7,
  },
  {
    hour: 19.5,
    sky: "#efcdc8",
    surround: "#ddb6b6",
    ambient: "#fbecee",
    ambientIntensity: 1.05,
    sun: "#ffd4c0",
    sunIntensity: 1.45,
  },
  {
    hour: 20.5,
    sky: "#a9acd0",
    surround: "#959cc6",
    ambient: "#d5d7f0",
    ambientIntensity: 1,
    sun: "#dde1f6",
    sunIntensity: 0.95,
  },
  { hour: 21.5, ...night },
  { hour: 24, ...night },
];

const channels = (hex: string): number[] => {
  return [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16));
};

const mixColour = (from: string, to: string, amount: number): string => {
  const ends = channels(to);
  const mixed = channels(from).map((channel, index) =>
    Math.round(channel + (ends[index] - channel) * amount),
  );

  return `#${mixed.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
};

const mix = (from: number, to: number, amount: number): number => {
  return from + (to - from) * amount;
};

/** The light at `hour`, from 0 up to 24, eased between the keyframes either side. */
const daylightAt = (hour: number): Daylight => {
  const found = keyframes.findIndex((keyframe) => keyframe.hour > hour);
  const next = found === -1 ? keyframes.length - 1 : Math.max(1, found);
  const before = keyframes[next - 1];
  const after = keyframes[next];
  const linear = Math.min(1, Math.max(0, (hour - before.hour) / (after.hour - before.hour)));
  const amount = linear * linear * (3 - 2 * linear);

  return {
    sky: mixColour(before.sky, after.sky, amount),
    surround: mixColour(before.surround, after.surround, amount),
    ambient: mixColour(before.ambient, after.ambient, amount),
    ambientIntensity: mix(before.ambientIntensity, after.ambientIntensity, amount),
    sun: mixColour(before.sun, after.sun, amount),
    sunIntensity: mix(before.sunIntensity, after.sunIntensity, amount),
  };
};

/** A clock reading the hour in `timeZone`, or this computer's own when it's unknown or unreadable. */
const clockIn = (timeZone: string | null): Intl.DateTimeFormat => {
  const options = { hour: "numeric", minute: "numeric", hourCycle: "h23" } as const;

  try {
    return new Intl.DateTimeFormat("en-GB", { ...options, timeZone: timeZone ?? undefined });
  } catch {
    return new Intl.DateTimeFormat("en-GB", options);
  }
};

/** The hour of the day in `timeZone` at `nowMs`, with the minutes as its fraction. */
const hourIn = (timeZone: string | null, nowMs: number): number => {
  const parts = clockIn(timeZone).formatToParts(nowMs);
  const part = (type: Intl.DateTimeFormatPartTypes): number => {
    return Number(parts.find((each) => each.type === type)?.value ?? 0);
  };

  return part("hour") + part("minute") / 60;
};

/**
 * The meadow's light at `nowMs` as it falls where the crib's owner is, so
 * every player sees the owner's morning or night whatever their own clock
 * says. With no time zone to go on yet, it's this computer's own.
 */
export const daylightIn = (timeZone: string | null, nowMs: number): Daylight => {
  return daylightAt(hourIn(timeZone, nowMs));
};
