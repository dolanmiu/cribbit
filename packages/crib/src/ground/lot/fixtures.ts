import type { Path } from "../geometry/polyline";
import { distance, lerp, type Vec2 } from "../geometry/vec2";
import type { NavBlocker } from "../navigation/navBlockers";
import type { Area } from "./lot";

/** The ground a fixture takes: a box square to the lot, or an oval such as a pond or a hill. */
export type FixtureShape =
  | ({ readonly kind: "box" } & Area)
  | {
      readonly kind: "oval";
      readonly at: Vec2;
      readonly radiusX: number;
      readonly radiusZ: number;
    };

/**
 * Something the meadow keeps for itself on the lot: the work yard, a break
 * spot, the pond, a hill or a tree. Walls stop at it and furniture keeps off
 * it, so nothing the household builds runs through the meadow's own things.
 */
export type Fixture = {
  /** What the tray calls it, as in "The pond is in the way". */
  readonly name: string;
  readonly shape: FixtureShape;
};

/** `shape` grown by `by` on every side. */
const grown = (shape: FixtureShape, by: number): FixtureShape => {
  return shape.kind === "box"
    ? {
        kind: "box",
        minX: shape.minX - by,
        maxX: shape.maxX + by,
        minZ: shape.minZ - by,
        maxZ: shape.maxZ + by,
      }
    : { ...shape, radiusX: shape.radiusX + by, radiusZ: shape.radiusZ + by };
};

/** An oval's frame, in which it is the unit circle about the origin. */
const unitOf = (oval: Extract<FixtureShape, { kind: "oval" }>, { x, z }: Vec2): Vec2 => {
  return { x: (x - oval.at.x) / oval.radiusX, z: (z - oval.at.z) / oval.radiusZ };
};

/** How far along `a` to `b` a box is first entered, by clipping the segment to it. */
const boxEntry = (box: Area, a: Vec2, b: Vec2): number | null => {
  let enter = 0;
  let leave = 1;
  const sides = [
    [a.x - b.x, a.x - box.minX],
    [b.x - a.x, box.maxX - a.x],
    [a.z - b.z, a.z - box.minZ],
    [b.z - a.z, box.maxZ - a.z],
  ];

  for (const [toward, room] of sides) {
    if (toward === 0) {
      if (room <= 0) {
        return null;
      }
    } else if (toward < 0) {
      enter = Math.max(enter, room / toward);
    } else {
      leave = Math.min(leave, room / toward);
    }
  }

  return enter < leave ? enter : null;
};

/** How far along `a` to `b` an oval is first entered, as the unit circle in its own frame. */
const ovalEntry = (oval: Extract<FixtureShape, { kind: "oval" }>, a: Vec2, b: Vec2) => {
  const start = unitOf(oval, a);
  const end = unitOf(oval, b);
  const way = { x: end.x - start.x, z: end.z - start.z };
  const startOut = start.x * start.x + start.z * start.z - 1;

  if (startOut < 0) {
    return 0;
  }

  const along = way.x * way.x + way.z * way.z;
  const toward = start.x * way.x + start.z * way.z;
  const reach = toward * toward - along * startOut;

  if (along === 0 || reach <= 0) {
    return null;
  }

  const enter = (-toward - Math.sqrt(reach)) / along;

  return enter >= 0 && enter < 1 ? enter : null;
};

/**
 * How far along the straight line from `a` to `b`, as a fraction, it first
 * comes within `margin` of `fixture`: 0 when it starts there, and `null` when
 * it never does.
 */
export const entryAlong = (fixture: Fixture, a: Vec2, b: Vec2, margin = 0): number | null => {
  const shape = grown(fixture.shape, margin);

  return shape.kind === "box" ? boxEntry(shape, a, b) : ovalEntry(shape, a, b);
};

/** The fixture `area` would stand on, if any, such as the bit of the pond under a piece of furniture. */
export const fixtureUnder = (area: Area, fixtures: readonly Fixture[]): Fixture | null => {
  return (
    fixtures.find(({ shape }) => {
      if (shape.kind === "box") {
        return (
          area.minX < shape.maxX &&
          area.maxX > shape.minX &&
          area.minZ < shape.maxZ &&
          area.maxZ > shape.minZ
        );
      }

      const nearest = {
        x: Math.min(area.maxX, Math.max(area.minX, shape.at.x)),
        z: Math.min(area.maxZ, Math.max(area.minZ, shape.at.z)),
      };
      const { x, z } = unitOf(shape, nearest);

      return x * x + z * z < 1;
    }) ?? null
  );
};

/**
 * What a stroke of walls builds once it meets the meadow's own things: each
 * path up to where it first comes within `margin` of a fixture, and nothing
 * after, so a wall dragged into the pond stops at its edge, with the fixture
 * it stopped at. Paths left shorter than `shortest` are dropped.
 */
export const stopAtFixtures = (
  paths: readonly Path[],
  fixtures: readonly Fixture[],
  margin: number,
  shortest: number,
): { readonly paths: Path[]; readonly stoppedAt: Fixture | null } => {
  const kept: Path[] = [];

  for (const path of paths) {
    const { kept: before, stoppedAt } = cutPath(path, fixtures, margin);

    if (pathSpan(before) >= shortest) {
      kept.push(before);
    }

    if (stoppedAt !== null) {
      return { paths: kept, stoppedAt };
    }
  }

  return { paths: kept, stoppedAt: null };
};

/** How far a path runs, end to end along its pieces. */
const pathSpan = (path: Path): number => {
  return path.slice(1).reduce((sum, to, index) => sum + distance(path[index], to), 0);
};

/** `path` up to where it first comes within `margin` of a fixture, and the fixture, if it got there. */
const cutPath = (
  path: Path,
  fixtures: readonly Fixture[],
  margin: number,
): { readonly kept: Path; readonly stoppedAt: Fixture | null } => {
  for (let index = 1; index < path.length; index += 1) {
    const from = path[index - 1];
    const to = path[index];
    const first = fixtures
      .map((fixture) => ({ fixture, entry: entryAlong(fixture, from, to, margin) }))
      .filter((met): met is { fixture: Fixture; entry: number } => met.entry !== null)
      .sort((a, b) => a.entry - b.entry)[0];

    if (first !== undefined) {
      return {
        kept: [...path.slice(0, index), lerp(from, to, first.entry)],
        stoppedAt: first.fixture,
      };
    }
  }

  return { kept: path, stoppedAt: null };
};

/** The points round a fixture's edge, in order: a box's corners, or `sides` points round an oval. */
export const fixtureEdge = (fixture: Fixture, sides = 40): Vec2[] => {
  const { shape } = fixture;

  if (shape.kind === "box") {
    return [
      { x: shape.minX, z: shape.minZ },
      { x: shape.maxX, z: shape.minZ },
      { x: shape.maxX, z: shape.maxZ },
      { x: shape.minX, z: shape.maxZ },
    ];
  }

  return Array.from({ length: sides }, (_, side) => {
    const angle = (side / sides) * 2 * Math.PI;

    return {
      x: shape.at.x + Math.cos(angle) * shape.radiusX,
      z: shape.at.z + Math.sin(angle) * shape.radiusZ,
    };
  });
};

/** How many sides an oval's outline has for walking round. */
const ovalSides = 12;

/**
 * The edges critters walk round for `fixture`, pushed out by `clearance`. An
 * oval becomes a polygon just outside it, so nobody cuts across its edge.
 */
export const fixtureOutline = (fixture: Fixture, clearance: number): NavBlocker[] => {
  // A polygon's sides fall inside the curve it is drawn through, so an oval's is drawn wider.
  const shape = grown(fixture.shape, clearance);
  const wider =
    shape.kind === "oval"
      ? {
          ...shape,
          radiusX: shape.radiusX / Math.cos(Math.PI / ovalSides),
          radiusZ: shape.radiusZ / Math.cos(Math.PI / ovalSides),
        }
      : shape;
  const corners = fixtureEdge({ ...fixture, shape: wider }, ovalSides);

  return corners.map((from, index) => ({ from, to: corners[(index + 1) % corners.length] }));
};
