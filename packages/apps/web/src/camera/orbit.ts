import { type Spot, storeyHeight, storeyOf } from "@punktown/crib/ground";

/**
 * Where the camera is, as someone turning a model in their hands would put it:
 * the spot on the ground it looks at, which way round and how steeply, and how
 * far off it stands.
 */
export type Orbit = {
  readonly x: number;
  readonly z: number;
  /** Its turn about the vertical, in radians, from looking along -z. */
  readonly turn: number;
  /** How far over the horizon it is, in radians: 0 would lie on the ground. */
  readonly tilt: number;
  readonly away: number;
};

/** Which way held keys push the view: across the screen, up it, round, and in or out. */
export type Push = {
  readonly right: number;
  readonly ahead: number;
  readonly round: number;
  readonly out: number;
};

/** The camera's upright field of view, in degrees: long enough to look like a model on a table. */
export const lens = 36;

/** How the meadow opens: close enough to count bricks, with the household in the middle. */
export const homeOrbit: Orbit = { x: 0.9, z: 2.4, turn: Math.PI / 4, tilt: 0.72, away: 25 };

/**
 * How far each part goes: from nearly down on the quay to nearly overhead,
 * from one critter to the whole island with sea round it, and never looking
 * at anything off the island.
 */
const limits = {
  x: [-15, 15],
  z: [-11, 11],
  tilt: [0.16, 1.42],
  away: [6, 72],
} as const;

const radiansPerPixel = { turn: 0.0045, tilt: 0.0036 };

/** How much one pixel of scrolling moves the camera in or out, as a share of how far off it is. */
const scrollShare = 0.0011;

/**
 * How much of the way to where it's going the camera covers in a second is
 * set by this: close behind a hand that's moving it, and gently when it goes
 * somewhere by itself, so you can see where it's taking you.
 */
const quickness = { steered: 11, gliding: 4.5 } as const;

const within = (value: number, [least, most]: readonly [number, number]): number => {
  return Math.min(most, Math.max(least, value));
};

const kept = (orbit: Orbit): Orbit => {
  return {
    x: within(orbit.x, limits.x),
    z: within(orbit.z, limits.z),
    turn: orbit.turn,
    tilt: within(orbit.tilt, limits.tilt),
    away: within(orbit.away, limits.away),
  };
};

/** The view `right` across the screen and `ahead` up it, along the ground, in world units. */
const moved = (orbit: Orbit, right: number, ahead: number): Orbit => {
  const [sin, cos] = [Math.sin(orbit.turn), Math.cos(orbit.turn)];

  return kept({
    ...orbit,
    x: orbit.x + cos * right - sin * ahead,
    z: orbit.z - sin * right - cos * ahead,
  });
};

/** The view after dragging round it by so many pixels: what's near follows the pointer. */
export const turned = (orbit: Orbit, dx: number, dy: number): Orbit => {
  return kept({
    ...orbit,
    turn: orbit.turn - dx * radiansPerPixel.turn,
    tilt: orbit.tilt + dy * radiansPerPixel.tilt,
  });
};

/**
 * The view after taking hold of the ground and dragging it by so many pixels
 * on a screen `height` tall, so what was grabbed stays under the pointer.
 */
export const dragged = (orbit: Orbit, dx: number, dy: number, height: number): Orbit => {
  const unitsPerPixel = (2 * orbit.away * Math.tan((lens * Math.PI) / 360)) / Math.max(1, height);

  return moved(orbit, -dx * unitsPerPixel, (dy * unitsPerPixel) / Math.sin(orbit.tilt));
};

/** The view after scrolling by so many pixels: down draws back, up comes in. */
export const scrolled = (orbit: Orbit, pixels: number): Orbit => {
  return zoomed(orbit, Math.exp(pixels * scrollShare));
};

/** The view `times` as far off, as two fingers pinching ask for. */
export const zoomed = (orbit: Orbit, times: number): Orbit => {
  return kept({ ...orbit, away: orbit.away * times });
};

/** The view after keys have pushed it for `seconds`. It crosses the screen at one pace however far off it is. */
export const pushed = (orbit: Orbit, push: Push, seconds: number): Orbit => {
  const length = Math.max(1, Math.hypot(push.right, push.ahead));
  const reach = (orbit.away * 0.45 * seconds) / length;
  const carried = moved(orbit, push.right * reach, push.ahead * reach);

  return kept({
    ...carried,
    turn: carried.turn + push.round * 1.7 * seconds,
    away: carried.away * Math.exp(push.out * 1.3 * seconds),
  });
};

/** How near the camera comes to somebody chosen: a little over half as far off as the meadow opens. */
const closeUpShare = 0.56;

/**
 * How far up the view they then stand, as a share of how far off the camera
 * is: just clear of the tray along the bottom, or, on a tall, narrow screen,
 * of the tray and the card over it, which take up half of it.
 */
const closeUpLift = { wide: 0.1, tall: 0.25 } as const;

/** The shape of the screen something is looked at on. */
export type Screen = { readonly width: number; readonly height: number };

/** How far round, and up, the camera may go to see past what's in the way: the least of it first. */
const waysPast = [0, 0.25, 0.5, 0.75, 1, 1.3]
  .flatMap((round) => (round === 0 ? [0] : [round, -round]))
  .flatMap((round) => [0, 0.15, 0.3, 0.45].map((up) => ({ round, up })))
  .sort((a, b) => Math.abs(a.round) + a.up - Math.abs(b.round) - b.up);

/** Whether somebody can be seen by a camera standing here. */
export type InSight = (eye: readonly [number, number, number]) => boolean;

/**
 * The view a little nearer to somebody standing at `at`, from the same side
 * as before, or as near to it as they can be seen from past the houses.
 * Someone already closer than that stays as close, so choosing one critter
 * after another never zooms back and forth.
 */
export const closeUp = (
  orbit: Orbit,
  at: Spot,
  { width, height }: Screen,
  isInSight: InSight = () => true,
): Orbit => {
  const away = Math.min(orbit.away, homeFor(width, height).away * closeUpShare);
  const lift = closeUpLift[height > width ? "tall" : "wide"];
  const views = waysPast.map(({ round, up }) => {
    const view = kept({ x: at.x, z: at.z, turn: orbit.turn + round, tilt: orbit.tilt + up, away });

    // Somebody upstairs is seen over ground further off than what they're above.
    return moved(view, 0, (storeyOf(at) * storeyHeight) / Math.tan(view.tilt) - away * lift);
  });

  return views.find((view) => isInSight(eyeOf(view))) ?? views[0];
};

/** Part of the way from one view to another, quick at first and settling, whatever the frame rate. */
export const eased = (
  from: Orbit,
  to: Orbit,
  seconds: number,
  pace: keyof typeof quickness = "steered",
): Orbit => {
  const share = 1 - Math.exp(-quickness[pace] * seconds);
  const toward = (a: number, b: number) => a + (b - a) * share;

  return {
    x: toward(from.x, to.x),
    z: toward(from.z, to.z),
    turn: toward(from.turn, to.turn),
    tilt: toward(from.tilt, to.tilt),
    away: toward(from.away, to.away),
  };
};

/** Where in the world the camera itself is. */
export const eyeOf = ({ x, z, turn, tilt, away }: Orbit): [number, number, number] => {
  const level = Math.cos(tilt) * away;

  return [x + Math.sin(turn) * level, Math.sin(tilt) * away, z + Math.cos(turn) * level];
};

/** The opening view for a screen of this shape: a tall, narrow one stands further off to take in as much. */
export const homeFor = (width: number, height: number): Orbit => {
  const narrowness = height > 0 && width > 0 ? height / width : 1;

  return { ...homeOrbit, away: homeOrbit.away * within(narrowness * 1.15, [1, 1.8]) };
};
