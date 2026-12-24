import type { Block, Vec2 } from "@cribbit/crib/ground";

export type Vec3 = readonly [number, number, number];
export type Uv = readonly [number, number];

/** What the town and its land are made of, each of which is drawn in one go for a whole house. */
export const stuffs = [
  "brick",
  "stone",
  "plaster",
  "tiles",
  "plain",
  "glass",
  "grass",
  "paving",
  "boards",
] as const;

export type Stuff = (typeof stuffs)[number];

/**
 * Raw buffers for one material, kept free of three so they're plain to test.
 * `springs` holds what each corner springs up from as its block lands: the
 * middle of its plot, then how high its block's foot is. `blocks` says which
 * block each belongs to, by its place in the sheets' `built`. `lids` is how
 * high each counts as being when a house is opened up: a roof hangs down past
 * the tops of the walls it sits on, and must come off with everything above.
 */
export type SheetArrays = {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly colours: Float32Array;
  readonly springs: Float32Array;
  readonly blocks: Uint16Array;
  readonly lids: Float32Array;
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
  /** Which way each corner looks by itself, for a face that's part of something round. */
  readonly normals?: readonly Vec3[];
};

/** Where to put faces as a house goes up. */
export type Sheets = {
  /** Says which block what follows belongs to, and stands on. */
  readonly on: (block: Block, middle: Vec2, foot: number) => void;
  /** Counts what follows as at least this high when its house is opened up, until the next block. */
  readonly under: (lid: number) => void;
  readonly face: (stuff: Stuff, face: Face) => void;
  readonly finish: () => FinishedSheets;
};

export type FinishedSheets = {
  readonly built: readonly Block[];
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

type Filling = {
  readonly positions: number[];
  readonly normals: number[];
  readonly uvs: number[];
  readonly colours: number[];
  readonly springs: number[];
  readonly blocks: number[];
  readonly lids: number[];
  readonly indices: number[];
};

const emptyFilling = (): Filling => ({
  positions: [],
  normals: [],
  uvs: [],
  colours: [],
  springs: [],
  blocks: [],
  lids: [],
  indices: [],
});

/** Starts the sheets of one house, with a pile of faces for each thing it's made of. */
export const startSheets = (): Sheets => {
  const filling = Object.fromEntries(stuffs.map((stuff) => [stuff, emptyFilling()])) as Record<
    Stuff,
    Filling
  >;
  const built: Block[] = [];
  let spring: Vec3 = [0, 0, 0];
  let lid = -1;

  return {
    on: (block, middle, foot) => {
      built.push(block);
      spring = [middle.x, middle.z, foot];
      lid = -1;
    },
    under: (height) => {
      lid = height;
    },
    face: (stuff, { corners, facing, colour, uvs, normals }) => {
      const into = filling[stuff];
      const first = into.blocks.length;
      const normal = normalOf(corners);
      const outward = dot3(normal, facing) >= 0;
      const light = lightOf(colour);

      corners.forEach((corner, index) => {
        into.positions.push(...corner);
        into.normals.push(
          ...(normals?.[index] ?? (outward ? normal : normal.map((part) => -part))),
        );
        into.uvs.push(...(uvs?.[index] ?? [0, 0]));
        into.colours.push(...light);
        into.springs.push(...spring);
        into.blocks.push(built.length - 1);
        into.lids.push(lid);
      });

      for (let corner = 2; corner < corners.length; corner += 1) {
        const [b, c] = outward ? [corner - 1, corner] : [corner, corner - 1];

        into.indices.push(first, first + b, first + c);
      }
    },
    finish: () => ({
      built,
      arrays: Object.fromEntries(
        stuffs.map((stuff): [Stuff, SheetArrays] => {
          const { positions, normals, uvs, colours, springs, blocks, lids, indices } =
            filling[stuff];

          return [
            stuff,
            {
              positions: new Float32Array(positions),
              normals: new Float32Array(normals),
              uvs: new Float32Array(uvs),
              colours: new Float32Array(colours),
              springs: new Float32Array(springs),
              blocks: new Uint16Array(blocks),
              lids: new Float32Array(lids),
              indices,
            },
          ];
        }),
      ) as Record<Stuff, SheetArrays>,
    }),
  };
};
