import { type Path, pathLength, slicePath } from "../building/geometry/polyline";
import {
  add,
  dot,
  normalise,
  perpendicular,
  scale,
  sub,
  type Vec2,
} from "../building/geometry/vec2";

type Vec3 = readonly [number, number, number];
type Uv = readonly [number, number];
type Range = readonly [number, number];

/** A flat four-sided face with the normal at each corner, and where each is on its face. */
type Quad = {
  readonly corners: readonly [Vec3, Vec3, Vec3, Vec3];
  readonly normals: readonly [Vec3, Vec3, Vec3, Vec3];
  readonly uvs: readonly [Uv, Uv, Uv, Uv];
};

/**
 * Raw buffers for a three.js `BufferGeometry`, kept free of three so they are
 * plain to test. `uvs` are in world units, along the path and up the face, so
 * courses of brick keep their size and carry on round a curve.
 */
export type RibbonArrays = {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: number[];
};

/** Corners sharper than this would push a mitre too far out, so it is capped at twice the width. */
const maxMitre = 2;

/**
 * Which way is sideways at each point of a path, scaled so both faces of a bent
 * wall stay parallel (a mitre). Ends take their only piece's sideways.
 */
const sideways = (points: readonly Vec2[]): Vec2[] => {
  const pieces = points
    .slice(1)
    .map((point, index) => perpendicular(normalise(sub(point, points[index]))));

  return points.map((_, index) => {
    const before = pieces[Math.max(index - 1, 0)];
    const after = pieces[Math.min(index, pieces.length - 1)];
    const side = normalise(add(before, after));

    return scale(side, 1 / Math.max(dot(side, before), 1 / maxMitre));
  });
};

const at = (point: Vec2, y: number): Vec3 => {
  return [point.x, y, point.z];
};

const flat = (direction: Vec2): Vec3 => {
  return [direction.x, 0, direction.z];
};

const repeat = (normal: Vec3): Quad["normals"] => {
  return [normal, normal, normal, normal];
};

/** A face's corners, `from` to `to` across and `low` to `high` up it, in the order quads list them. */
const upright = (from: number, to: number, low: number, high: number): Quad["uvs"] => {
  return [
    [from, low],
    [to, low],
    [to, high],
    [from, high],
  ];
};

/** Two triangles for a quad, wound so the face points along its normals. */
const trianglesFor = (quad: Quad, first: number): number[] => {
  const [a, b, c] = quad.corners;
  const edge1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const edge2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const facing = [
    edge1[1] * edge2[2] - edge1[2] * edge2[1],
    edge1[2] * edge2[0] - edge1[0] * edge2[2],
    edge1[0] * edge2[1] - edge1[1] * edge2[0],
  ];
  const wanted = quad.normals[0];
  const agrees = facing[0] * wanted[0] + facing[1] * wanted[1] + facing[2] * wanted[2] >= 0;
  const order = agrees ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];

  return order.map((corner) => first + corner);
};

/**
 * A solid band following a path: the stretch `along` it, `up` from the ground,
 * `width` thick. Its sides are shaded smoothly round curves, which is what makes
 * a curved wall look curved rather than faceted. The underside is never seen
 * from the camera, so it is left open.
 */
export const ribbonArrays = (path: Path, along: Range, up: Range, width: number): RibbonArrays => {
  const points = slicePath(path, along[0], along[1]);
  const sides = sideways(points).map((side) => scale(side, width / 2));
  const left = points.map((point, index) => add(point, sides[index]));
  const right = points.map((point, index) => sub(point, sides[index]));
  const [bottom, top] = up;
  const last = points.length - 1;
  const run = points.map((_, index) => along[0] + pathLength(points.slice(0, index + 1)));
  const strips = points.slice(1).flatMap((_, step): Quad[] => {
    const [i, j] = [step, step + 1];
    const [outI, outJ] = [flat(normalise(sides[i])), flat(normalise(sides[j]))];
    const [inI, inJ]: Vec3[] = [outI, outJ].map(([x, y, z]) => [-x, y, -z] as const);

    return [
      {
        corners: [at(left[i], bottom), at(left[j], bottom), at(left[j], top), at(left[i], top)],
        normals: [outI, outJ, outJ, outI],
        uvs: upright(run[i], run[j], bottom, top),
      },
      {
        corners: [at(right[i], bottom), at(right[j], bottom), at(right[j], top), at(right[i], top)],
        normals: [inI, inJ, inJ, inI],
        uvs: upright(run[i], run[j], bottom, top),
      },
      {
        corners: [at(left[i], top), at(right[i], top), at(right[j], top), at(left[j], top)],
        normals: repeat([0, 1, 0]),
        uvs: [
          [run[i], 0],
          [run[i], width],
          [run[j], width],
          [run[j], 0],
        ],
      },
    ];
  });
  const startFacing = flat(normalise(sub(points[0], points[1])));
  const endFacing = flat(normalise(sub(points[last], points[last - 1])));
  const caps: Quad[] = [
    {
      corners: [at(left[0], bottom), at(right[0], bottom), at(right[0], top), at(left[0], top)],
      normals: repeat(startFacing),
      uvs: upright(0, width, bottom, top),
    },
    {
      corners: [
        at(left[last], bottom),
        at(right[last], bottom),
        at(right[last], top),
        at(left[last], top),
      ],
      normals: repeat(endFacing),
      uvs: upright(0, width, bottom, top),
    },
  ];
  const quads = [...strips, ...caps];

  return {
    positions: new Float32Array(quads.flatMap((quad) => quad.corners.flat())),
    normals: new Float32Array(quads.flatMap((quad) => quad.normals.flat())),
    uvs: new Float32Array(quads.flatMap((quad) => quad.uvs.flat())),
    indices: quads.flatMap((quad, index) => trianglesFor(quad, index * 4)),
  };
};

/** Several ribbons as one set of buffers, so a wall's many small trims are drawn in one go. */
export const joinRibbons = (ribbons: readonly RibbonArrays[]): RibbonArrays => {
  const firsts = ribbons.map((_, index) =>
    ribbons.slice(0, index).reduce((sum, { positions }) => sum + positions.length / 3, 0),
  );

  return {
    positions: new Float32Array(ribbons.flatMap(({ positions }) => [...positions])),
    normals: new Float32Array(ribbons.flatMap(({ normals }) => [...normals])),
    uvs: new Float32Array(ribbons.flatMap(({ uvs }) => [...uvs])),
    indices: ribbons.flatMap(({ indices }, index) => indices.map((at) => at + firsts[index])),
  };
};
