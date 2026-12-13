/**
 * What a critter does once it gets somewhere: work at its desk, catch your
 * eye, rest, take a card off the task board, or hand in its work at the tray,
 * cheered or crestfallen by how it went. On a break it snacks, naps, plays,
 * chats, splashes or curls up somewhere cosy, by the need it sees to. At work
 * it reads at the bookshelf, rummages in the filing cabinet, hammers at the
 * workbench, posts at the mailbox or ponders at its desk, by its agent's step.
 * Making a meal, it reaches into the fridge, chops, stirs, plates up, eats
 * and washes up. Washing itself, it scrubs under the shower or sinks into a
 * bath, rubs itself dry with a towel and brushes its teeth. For fun, it sits
 * back to watch the television, leans over the pool table to take a shot,
 * swims, or gazes into a fish tank or a terrarium.
 */
export type Pose =
  | "desk"
  | "you"
  | "rest"
  | "board"
  | "cheer"
  | "slump"
  | "snack"
  | "nap"
  | "play"
  | "chat"
  | "splash"
  | "cosy"
  | "read"
  | "rummage"
  | "hammer"
  | "post"
  | "ponder"
  | "fetch"
  | "chop"
  | "stir"
  | "serve"
  | "eat"
  | "wash"
  | "shower"
  | "soak"
  | "dry"
  | "brush"
  | "watch"
  | "cue"
  | "swim"
  | "gaze";

/**
 * How a critter holds itself at a moment: how high it is off the ground, how
 * far it leans forward, how far it has turned from the way it faces, and how
 * much it stretches up (squashing a little at the waist to keep its volume).
 */
export type Posture = {
  readonly lift: number;
  readonly pitch: number;
  readonly turn: number;
  readonly stretch: number;
};

export const restingPosture: Posture = {
  lift: 0,
  pitch: 0,
  turn: 0,
  stretch: 0,
};

/** One smooth rise and fall over `duration` seconds, and nothing either side of it. */
const bump = (seconds: number, duration: number): number => {
  return seconds >= 0 && seconds <= duration ? Math.sin((seconds / duration) * Math.PI) : 0;
};

/** How long a critter at the pool table takes over each shot: lining it up, then watching the balls roll. */
const shotEvery = 4;
const aimFor = 1.8;

/** How far a critter leans in over the pool table to line up a shot, which its cue is held for. */
export const aimingLean = 0.15;

/** How often something on the television makes a critter watching it laugh. */
const laughEvery = 6.5;

/**
 * How long a fish takes to cross a tank and back, which a critter gazing in
 * follows with its head, and how often it spots something that makes it hop.
 */
const fishCrossing = 7;
const delightEvery = 5.5;

/** How long a critter takes between hops to catch your eye. */
const beckonEvery = 1.8;

/** How often a working critter looks up from its laptop, and how long a resting one sits before looking about. */
const deskMomentEvery = 10;
const lookAboutEvery = 9;

/**
 * A working critter's small moments: every so often it glances at its
 * neighbour one way, stretches, then glances the other way, so a yard of
 * busy critters never looks like a row of statues.
 */
const deskPosture = (seconds: number): Posture => {
  const moment = Math.floor(seconds / deskMomentEvery) % 3;
  const into = seconds % deskMomentEvery;
  const patter = Math.abs(Math.sin(seconds * 9)) * 0.025;

  if (moment === 1) {
    return {
      ...restingPosture,
      stretch: 0.1 * bump(into, 1.2),
      lift: into < 1.2 ? 0 : patter,
    };
  }

  return {
    ...restingPosture,
    lift: patter,
    turn: (moment === 0 ? 0.6 : -0.6) * bump(into, 1.6),
  };
};

const postures: Readonly<Record<Pose, (seconds: number) => Posture>> = {
  desk: deskPosture,
  you: (seconds) => {
    const phase = (seconds % beckonEvery) / 0.4;

    return {
      ...restingPosture,
      lift: phase < 1 ? Math.sin(phase * Math.PI) * 0.22 : 0,
    };
  },
  rest: (seconds) => {
    const into = seconds % lookAboutEvery;

    return {
      ...restingPosture,
      turn: into < 2.4 ? 0.45 * Math.sin((into / 2.4) * 2 * Math.PI) : 0,
    };
  },
  board: (seconds) => ({
    ...restingPosture,
    lift: 0.1 * bump(seconds, 0.35),
    pitch: 0.22 * bump(seconds - 0.35, 0.6),
    stretch: 0.08 * bump(seconds - 0.35, 0.6),
  }),
  cheer: (seconds) => ({
    ...restingPosture,
    lift: seconds < 0.8 ? 0.2 * Math.abs(Math.sin((seconds / 0.4) * Math.PI)) : 0,
  }),
  slump: (seconds) => ({
    ...restingPosture,
    lift: -0.03 * Math.min(1, seconds / 0.4),
    pitch: 0.3 * Math.min(1, seconds / 0.4),
  }),
  snack: (seconds) => {
    const munch = Math.abs(Math.sin(seconds * 6));

    return { ...restingPosture, lift: -0.02 * munch, pitch: 0.12 * munch };
  },
  nap: (seconds) => ({
    ...restingPosture,
    lift: -0.06,
    pitch: 0.25,
    stretch: -0.05 + 0.03 * Math.sin(seconds * 1.5),
  }),
  play: (seconds) => ({
    ...restingPosture,
    lift: 0.18 * Math.abs(Math.sin(seconds * 3)),
    turn: 1.2 * Math.sin(seconds * 0.8),
  }),
  chat: (seconds) => ({
    ...restingPosture,
    lift: seconds % 3 < 1.5 ? 0.03 * Math.abs(Math.sin(seconds * 8)) : 0,
    turn: 0.3 * Math.sin(seconds * 0.9),
  }),
  splash: (seconds) => ({
    ...restingPosture,
    lift: 0.08 * Math.abs(Math.sin(seconds * 5)),
    turn: 0.2 * Math.sin(seconds * 10),
  }),
  cosy: (seconds) => ({
    ...restingPosture,
    lift: -0.03,
    stretch: -0.07 + 0.02 * Math.sin(seconds * 1.2),
  }),
  read: (seconds) => ({
    ...restingPosture,
    pitch: 0.15,
    turn: 0.25 * bump(seconds % 4, 0.5),
  }),
  rummage: (seconds) => ({
    ...restingPosture,
    pitch: 0.35,
    turn: 0.2 * Math.sin(seconds * 7),
    lift: 0.02 * Math.abs(Math.sin(seconds * 7)),
  }),
  hammer: (seconds) => {
    const swing = Math.abs(Math.sin(seconds * 5));

    return { ...restingPosture, pitch: 0.28 * swing, lift: 0.04 * swing };
  },
  post: (seconds) => ({
    ...restingPosture,
    lift: 0.1 * bump(seconds % 3, 0.35),
    stretch: 0.1 * bump((seconds % 3) - 0.35, 0.7),
  }),
  ponder: (seconds) => ({
    ...restingPosture,
    pitch: -0.12,
    turn: 0.7 * Math.sin(seconds * 0.6),
  }),
  // Reaching in, looking along the shelves, and straightening up with an armful.
  fetch: (seconds) => ({
    ...restingPosture,
    pitch: 0.3 * bump(seconds % 2.4, 1.6),
    turn: 0.25 * Math.sin(seconds * 1.3),
    stretch: 0.06 * bump((seconds % 2.4) - 1.6, 0.6),
  }),
  chop: (seconds) => {
    const knife = Math.abs(Math.sin(seconds * 9));

    return { ...restingPosture, pitch: 0.18 + 0.08 * knife, lift: 0.015 * knife };
  },
  stir: (seconds) => ({
    ...restingPosture,
    pitch: 0.16,
    turn: 0.18 * Math.sin(seconds * 4),
    lift: 0.012 * Math.abs(Math.cos(seconds * 4)),
  }),
  serve: (seconds) => ({
    ...restingPosture,
    pitch: 0.2 * bump(seconds % 2, 0.8),
    turn: 0.15 * Math.sin(seconds * 2),
  }),
  eat: (seconds) => {
    const bite = Math.abs(Math.sin(seconds * 4));

    return { ...restingPosture, pitch: 0.1 + 0.1 * bite, lift: -0.01 * bite };
  },
  wash: (seconds) => ({
    ...restingPosture,
    pitch: 0.22,
    turn: 0.22 * Math.sin(seconds * 7),
    lift: 0.01 * Math.abs(Math.sin(seconds * 7)),
  }),
  // Face up into the water, scrubbing side to side, with a happy wiggle now and then.
  shower: (seconds) => ({
    ...restingPosture,
    pitch: -0.14,
    turn: 0.35 * Math.sin(seconds * 3.2),
    stretch: 0.05 * bump(seconds % 3.5, 0.6),
  }),
  // Sunk in to its middle, swaying in the warm water.
  soak: (seconds) => ({
    ...restingPosture,
    lift: -0.16,
    pitch: -0.12,
    turn: 0.18 * Math.sin(seconds * 0.7),
    stretch: -0.05 + 0.02 * Math.sin(seconds * 1.4),
  }),
  // Rubbing its head with a towel, quick and fluffy.
  dry: (seconds) => ({
    ...restingPosture,
    pitch: 0.12,
    turn: 0.3 * Math.sin(seconds * 9),
    stretch: 0.04 * Math.abs(Math.sin(seconds * 4.5)),
  }),
  brush: (seconds) => ({
    ...restingPosture,
    pitch: 0.08,
    turn: 0.08 * Math.sin(seconds * 14),
    lift: 0.008 * Math.abs(Math.sin(seconds * 14)),
  }),
  // Sat back on the sofa, giggling now and then at something on.
  watch: (seconds) => {
    const into = seconds % laughEvery;

    return {
      ...restingPosture,
      pitch: -0.06,
      lift: into < 1 ? 0.04 * Math.abs(Math.sin(into * 3 * Math.PI)) : 0,
      turn: 0.06 * Math.sin(seconds * 0.5),
    };
  },
  // Bent low over the table lining up a shot, then up to watch where the balls go.
  cue: (seconds) => {
    const into = seconds % shotEvery;
    const aiming = into < aimFor;

    return {
      ...restingPosture,
      pitch: aiming ? aimingLean : 0.04,
      turn: aiming ? 0.04 * Math.sin(seconds * 6) : 0.35 * Math.sin((into - aimFor) * 1.4),
      stretch: aiming ? -0.04 : 0.05 * bump(into - aimFor, 0.4),
    };
  },
  // Nose to the glass, following a fish across and back, with a hop when something catches its eye.
  gaze: (seconds) => {
    const into = seconds % delightEvery;

    return {
      ...restingPosture,
      pitch: 0.1 + 0.02 * Math.sin(seconds * 1.3),
      turn: 0.3 * Math.sin((seconds / fishCrossing) * Math.PI * 2),
      lift: 0.05 * bump(into, 0.45),
      stretch: 0.06 * bump(into, 0.45),
    };
  },
  // Bobbing in the water, paddling along with a lean into each stroke.
  swim: (seconds) => ({
    ...restingPosture,
    lift: -0.06 + 0.03 * Math.sin(seconds * 2.2),
    pitch: 0.18 + 0.05 * Math.sin(seconds * 4.4),
    turn: 0.25 * Math.sin(seconds * 1.1),
  }),
};

/**
 * How a critter holds itself `seconds` into a pose. `phase` shifts its small
 * moments, so critters side by side don't stretch in step.
 */
export const postureAt = (pose: Pose, seconds: number, phase = 0): Posture => {
  return postures[pose](Math.max(0, seconds) + phase);
};

/** How long a critter lingers at a stop on its way somewhere, in seconds. */
export const lingerFor: Readonly<Record<"board" | "cheer" | "slump", number>> = {
  board: 1.1,
  cheer: 1,
  slump: 1.6,
};

/** How far a critter dips its head `seconds` into nodding hello to someone it passes. */
export const nodPitch = (seconds: number): number => {
  return 0.35 * bump(seconds, 0.6);
};
