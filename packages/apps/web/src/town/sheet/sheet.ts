import { type Block, mostStoreys, type Vec2 } from "@punktown/crib/ground";

import { crownOf } from "../size";

export type Vec3 = readonly [number, number, number];
export type Uv = readonly [number, number];

/**
 * What the town and its land are made of, each of which is drawn in one go for
 * a whole house. `cut` is the tops of walls that have been cut through, which
 * only show while a house is open.
 */
export const stuffs = [
  "brick",
  "stone",
  "plaster",
  "tiles",
  "plain",
  "glass",
  "grass",
  "turf",
  "panels",
  "paving",
  "boards",
  "cut",
] as const;

export type Stuff = (typeof stuffs)[number];

/**
 * Raw buffers for one material, kept free of three so they're plain to test.
 * `springs` holds what each corner springs up from as its block lands: the
 * middle of its plot, then how high its block's foot is. `blocks` says which
 * block each belongs to, by its place in the sheets' `built`.
 *
 * The rest is for opening a house up. `cuts` says how each corner's cut: 1 for
 * a wall, a floor or a roof, which is cut through, or 0 for whatever's fitted to
 * one, which is cut down to what's left of it; then the storey it belongs to;
 * then which of the sheets' `walls` it's part of. `lids` is how high up a wall
 * counts as being at the least, or how high the foot of what's fitted to it is:
 * anything standing wholly over the cut goes, and a roof hangs down past the
 * tops of the walls it sits on, so it must go with everything above. `outwards`
 * is which way the wall it's part of looks, over the ground, or nothing for what
 * isn't part of one, and `ends` how far off the walls at its two ends are, as a
 * share of the way the cut takes to come down to them.
 */
export type SheetArrays = {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly colours: Float32Array;
  readonly springs: Float32Array;
  readonly blocks: Uint16Array;
  readonly lids: Float32Array;
  readonly outwards: Float32Array;
  readonly cuts: Float32Array;
  readonly ends: Float32Array;
  readonly indices: number[];
};

/**
 * Glass has no pattern, so where its corners are on one says instead how
 * brightly it's lit from behind at night, from 0 to 1.
 */
export const litPane = (lit: number): readonly Uv[] => {
  return [0, 1, 2, 3].map(() => [lit, 0] as const);
};

/** A flat face of a block, its corners in order round it. */
export type Face = {
  readonly corners: readonly Vec3[];
  /** Roughly which way it looks, which says which side of it is the outside. */
  readonly facing: Vec3;
  readonly colour: string;
  /** Where each corner is on its pattern, in world units; left out for a plain colour. */
  readonly uvs?: readonly Uv[];
  /** Whether it's a face of a wall, a floor or a roof itself, rather than of something fitted to one. */
  readonly solid?: boolean;
  /** How high the foot of the thing it's a face of is, if that's lower than its own. */
  readonly foot?: number;
  /** Which way each corner looks by itself, for a face that's part of something round. */
  readonly normals?: readonly Vec3[];
};

const nowhere: Vec2 = { x: 0, z: 0 };

/** What the cut through a wall runs on into at one end: which way that wall looks, and how high it's cut at the back. */
export type NextWall = { readonly out: Vec2; readonly crown: number };

/** A wall as whoever cuts through it needs to know it, over the ground. */
export type WallRun = {
  /** Which way it looks at a place on it: the same all along a straight one. */
  readonly outAt: (at: Vec2) => Vec2;
  /** How high it's cut where it's at the back. */
  readonly crown: number;
  /** The storey it goes up from. Off the ground, it's there only while that's being looked at, or it would hang in the air. */
  readonly from: number;
  /**
   * The walls at either end of it, by which storey is being looked at: a room
   * can go round another way on the next floor up. None for what has no ends.
   */
  readonly meets: readonly (readonly [NextWall, NextWall])[];
  /** How far a place on it is from each end, as a share of the way the cut takes to come down to there. */
  readonly fromEnds: (at: Vec2) => readonly [number, number];
};

/** A wall with no ends, all the way round something, and how high it's cut where it's at the back. */
export const roundWall = (outAt: WallRun["outAt"], crown: number, from = 0): WallRun => ({
  outAt,
  crown,
  from,
  meets: [],
  fromEnds: () => [1, 1],
});

/** What isn't part of a wall looks no way at all, and stays only if it's on the ground floor. */
const noWall = roundWall(() => nowhere, crownOf(1));

/** As high as anything goes, and higher. */
const skyHigh = 1000;

const floors = Array.from({ length: mostStoreys }, (_, storey) =>
  roundWall(() => nowhere, skyHigh, storey),
);

/** For the floor of a storey and what goes with it, such as stairs up from it: all there while it's looked at, or gone. */
export const onFloor = (storey: number): WallRun => floors[storey];

/** Where to put faces as a house goes up. */
export type Sheets = {
  /** Says which block what follows belongs to, and stands on. */
  readonly on: (block: Block, middle: Vec2, foot: number) => void;
  /** Counts what follows as at least this high when its house is opened up, until the next block. */
  readonly under: (lid: number) => void;
  /** Says which wall what follows is part of, or `null` once it's done. */
  readonly wall: (run: WallRun | null) => void;
  readonly face: (stuff: Stuff, face: Face) => void;
  readonly finish: () => FinishedSheets;
};

export type FinishedSheets = {
  readonly built: readonly Block[];
  /** Every wall any of it is part of. */
  readonly walls: readonly WallRun[];
  readonly arrays: Readonly<Record<Stuff, SheetArrays>>;
};

/** One channel of a colour as written, as light. */
const toLight = (channel: number): number => {
  return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
};

const lights = new Map<string, Vec3>();

/** A colour as three's buffers want it, worked out once for each. */
const lightOf = (colour: string): Vec3 => {
  const known = lights.get(colour);

  if (known !== undefined) {
    return known;
  }

  const [r, g, b] = [1, 3, 5].map((at) => toLight(parseInt(colour.slice(at, at + 2), 16) / 255));

  lights.set(colour, [r, g, b]);

  return [r, g, b];
};

const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const dot3 = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Which way a flat outline looks, by the area it sweeps, which holds up with corners in a line. */
const normalOf = (corners: readonly Vec3[]): Vec3 => {
  const sum = corners.slice(2).reduce<Vec3>(
    (total, corner, index) => {
      const part = cross(minus(corners[index + 1], corners[0]), minus(corner, corners[0]));

      return [total[0] + part[0], total[1] + part[1], total[2] + part[2]];
    },
    [0, 0, 0],
  );
  const length = Math.hypot(...sum);

  return length < 1e-9 ? [0, 1, 0] : [sum[0] / length, sum[1] / length, sum[2] / length];
};

/** Where a corner is on a pattern when there isn't one. */
const unmarked: Uv = [0, 0];

/** How many numbers each corner has in every buffer. */
const sizes = {
  positions: 3,
  normals: 3,
  uvs: 2,
  colours: 3,
  springs: 3,
  blocks: 1,
  lids: 1,
  outwards: 2,
  cuts: 3,
  ends: 2,
} as const;

type Buffers = Omit<SheetArrays, "indices">;

/** Buffers with room for so many corners, holding whatever was in the ones before. */
const buffersFor = (corners: number, before?: Buffers): Buffers =>
  Object.fromEntries(
    (Object.keys(sizes) as (keyof typeof sizes)[]).map((name) => {
      const length = corners * sizes[name];
      const buffer = name === "blocks" ? new Uint16Array(length) : new Float32Array(length);

      buffer.set(before?.[name].subarray(0, length) ?? []);

      return [name, buffer];
    }),
  ) as Buffers;

/** One pile of faces, in buffers that double in size whenever they're full. */
type Filling = { buffers: Buffers; corners: number; room: number; readonly indices: number[] };

const emptyFilling = (): Filling => ({
  buffers: buffersFor(0),
  corners: 0,
  room: 0,
  indices: [],
});

/** How many corners a pile has room for once there's anything in it. */
const firstRoom = 256;

/** Takes the next places in a pile, for the corners of one more face. */
const takeRoom = (into: Filling, corners: number): number => {
  const first = into.corners;

  into.corners += corners;

  if (into.corners > into.room) {
    into.room = Math.max(firstRoom, into.room * 2, into.corners);
    into.buffers = buffersFor(into.room, into.buffers);
  }

  return first;
};

const put2 = (into: Float32Array, at: number, a: number, b: number): void => {
  into[at * 2] = a;
  into[at * 2 + 1] = b;
};

const put3 = (into: Float32Array, at: number, a: number, b: number, c: number): void => {
  into[at * 3] = a;
  into[at * 3 + 1] = b;
  into[at * 3 + 2] = c;
};

/** Starts the sheets of one house, with a pile of faces for each thing it's made of. */
export const startSheets = (): Sheets => {
  const filling = Object.fromEntries(stuffs.map((stuff) => [stuff, emptyFilling()])) as Record<
    Stuff,
    Filling
  >;
  const built: Block[] = [];
  const walls = new Map<WallRun, number>([[noWall, 0]]);
  let spring: Vec3 = [0, 0, 0];
  let lid = -1;
  let run = noWall;

  return {
    on: (block, middle, foot) => {
      built.push(block);
      spring = [middle.x, middle.z, foot];
      lid = -1;
      run = noWall;
    },
    under: (height) => {
      lid = height;
    },
    wall: (next) => {
      run = next ?? noWall;

      if (!walls.has(run)) {
        walls.set(run, walls.size);
      }
    },
    face: (stuff, { corners, facing, colour, uvs, normals, solid = false, foot }) => {
      const into = filling[stuff];
      const first = takeRoom(into, corners.length);
      const to = into.buffers;
      const normal = normalOf(corners);
      const outward = dot3(normal, facing) >= 0;
      const light = lightOf(colour);
      const stands = solid ? lid : Math.max(lid, foot ?? Math.min(...corners.map(([, y]) => y)));
      const flat: Vec3 = outward ? normal : [-normal[0], -normal[1], -normal[2]];
      const { storey } = built[built.length - 1];
      const wall = walls.get(run) ?? 0;

      // A town has hundreds of thousands of corners, so each goes straight where it's drawn from.
      for (let corner = 0; corner < corners.length; corner += 1) {
        const index = first + corner;
        const [x, y, z] = corners[corner];
        const at = { x, z };
        const out = run.outAt(at);
        const ends = run.fromEnds(at);
        const looks = normals?.[corner] ?? flat;
        const uv = uvs?.[corner] ?? unmarked;

        put3(to.positions, index, x, y, z);
        put3(to.normals, index, looks[0], looks[1], looks[2]);
        put3(to.colours, index, light[0], light[1], light[2]);
        put3(to.springs, index, spring[0], spring[1], spring[2]);
        put3(to.cuts, index, solid ? 1 : 0, storey, wall);
        put2(to.uvs, index, uv[0], uv[1]);
        put2(to.outwards, index, out.x, out.z);
        put2(to.ends, index, ends[0], ends[1]);
        to.blocks[index] = built.length - 1;
        to.lids[index] = stands;
      }

      for (let corner = 2; corner < corners.length; corner += 1) {
        const [b, c] = outward ? [corner - 1, corner] : [corner, corner - 1];

        into.indices.push(first, first + b, first + c);
      }
    },
    finish: () => ({
      built,
      walls: [...walls.keys()],
      arrays: Object.fromEntries(
        stuffs.map((stuff) => {
          const { buffers, corners, indices } = filling[stuff];

          return [stuff, { ...buffersFor(corners, buffers), indices }];
        }),
      ) as Record<Stuff, SheetArrays>,
    }),
  };
};
