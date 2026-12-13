/**
 * Where each soap bubble, puff of steam and drop of water is at a moment,
 * worked out from the moment alone: each particle loops through a life of its
 * own, starting at its own point in it, and comes back somewhere a little
 * different each time round. Nothing is kept between frames, so a bath looks
 * the same however its frames fall, and a still frame is just one moment.
 */

/** One particle at a moment: where it is from where it rises, how big it is, and how opaque. */
export type Particle = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
  readonly opacity: number;
};

/** A number in [0, 1) from `n`, the same every time, to scatter particles without a random source. */
export const scatter = (n: number): number => {
  const wide = Math.sin(n * 127.1 + 311.7) * 43758.5453;

  return wide - Math.floor(wide);
};

/**
 * How far through its life particle `index` of `count` is at `seconds`, and
 * which time round it's on, so each starts at its own moment and lands
 * somewhere new each round.
 */
const lifeOf = (index: number, count: number, seconds: number, life: number) => {
  const lived = seconds / life + index / count + scatter(index) * 0.5;
  const round = Math.floor(lived);

  return { through: lived - round, seed: index * 31 + round * 7 };
};

/** A rise and fall over `through` from 0 to 1, peaking at 1 halfway. */
const swell = (through: number): number => Math.sin(Math.PI * Math.min(1, Math.max(0, through)));

/**
 * How suds rise where a critter washes: how many there are, how long each
 * lasts, how wide and how deep they start round it (an oval, as a bath is
 * long), between which heights, how far each rises, and how big they grow.
 */
export type SudsShape = {
  readonly count: number;
  readonly life: number;
  readonly wide: number;
  readonly deep: number;
  readonly from: readonly [number, number];
  readonly rise: number;
  readonly sizes: readonly [number, number];
};

export const sudsShapes = {
  // All over a critter under the shower, floating up and off it.
  shower: {
    count: 18,
    life: 2.6,
    wide: 0.34,
    deep: 0.3,
    from: [0.15, 0.85],
    rise: 0.55,
    sizes: [0.03, 0.075],
  },
  // On the bath's water round the critter, drifting up from the foam.
  bath: {
    count: 22,
    life: 3.4,
    wide: 0.42,
    deep: 0.2,
    from: [0, 0.05],
    rise: 0.5,
    sizes: [0.035, 0.09],
  },
  // Toothpaste froth at the mouth.
  brush: {
    count: 9,
    life: 1.3,
    wide: 0.1,
    deep: 0.05,
    from: [0, 0.04],
    rise: 0.2,
    sizes: [0.02, 0.045],
  },
} as const satisfies Record<string, SudsShape>;

/** Where suds start rising, by what a critter's doing: in the shower, in the bath, or brushing its teeth. */
export type SudsKind = keyof typeof sudsShapes;

/**
 * Soap bubble `index` of `kind` at `seconds`: it swells quickly as it comes
 * off, rises wobbling, and pops at the end of its life, gone in a moment.
 */
export const bubbleAt = (kind: SudsKind, index: number, seconds: number): Particle => {
  const shape: SudsShape = sudsShapes[kind];
  const { through, seed } = lifeOf(index, shape.count, seconds, shape.life);
  const angle = scatter(seed) * 2 * Math.PI;
  const out = 0.45 + 0.55 * scatter(seed + 1);
  const [low, high] = shape.from;
  const [small, big] = shape.sizes;
  const grown = Math.min(1, through / 0.15);
  const popped = through > 0.92 ? 0 : 1;
  const wobble = Math.sin(through * 9 + seed) * 0.03;

  return {
    x: Math.cos(angle) * shape.wide * out + wobble,
    y: low + (high - low) * scatter(seed + 2) + shape.rise * through ** 0.8,
    z: Math.sin(angle) * shape.deep * out,
    size: (small + (big - small) * scatter(seed + 3)) * grown * popped,
    opacity: 1,
  };
};

/** How steam rises: how many puffs, how long each lasts, how far they rise and spread, and how big they grow. */
const steam = {
  count: 8,
  life: 4.2,
  rise: 1.1,
  spread: 0.36,
  sizes: [0.08, 0.3],
  peak: 0.3,
} as const;

/** How many puffs of steam rise off a hot bath or shower. */
export const puffCount = steam.count;

/**
 * Puff of steam `index` at `seconds`: it rises slowly, spreading and
 * drifting as it goes, fading in and then away.
 */
export const puffAt = (index: number, seconds: number): Particle => {
  const { through, seed } = lifeOf(index, steam.count, seconds, steam.life);
  const angle = scatter(seed) * 2 * Math.PI;
  const out = steam.spread * (0.3 + 0.7 * through) * scatter(seed + 1);
  const [small, big] = steam.sizes;

  return {
    x: Math.cos(angle) * out + Math.sin(through * 3 + seed) * 0.05,
    y: steam.rise * through,
    z: Math.sin(angle) * out,
    size: small + (big - small) * through,
    opacity: steam.peak * swell(through) ** 1.5,
  };
};

/** How a shower's spray falls: how many drops, how quickly, how far, and how wide it fans out. */
const spray = { count: 30, life: 0.6, head: 0.07, fan: 0.24, streak: 0.13 } as const;

/** How many drops are falling from a shower head at once. */
export const dropCount = spray.count;

/** How long a drop of shower water looks as it falls, which its streak is drawn. */
export const dropStreak = spray.streak;

/**
 * Drop `index` of a shower's spray at `seconds`, falling `fall` from the
 * head: it leaves somewhere across the head and fans out as it falls,
 * gathering speed.
 */
export const dropAt = (index: number, seconds: number, fall: number): Particle => {
  const { through, seed } = lifeOf(index, spray.count, seconds, spray.life);
  const angle = scatter(seed) * 2 * Math.PI;
  const start = spray.head * Math.sqrt(scatter(seed + 1));
  const fallen = through ** 1.4;
  const out = start + (spray.fan - spray.head) * fallen * (0.5 + 0.5 * scatter(seed + 2));

  return {
    x: Math.cos(angle) * out,
    y: -fall * fallen,
    z: Math.sin(angle) * out,
    size: 1,
    opacity: 1,
  };
};
