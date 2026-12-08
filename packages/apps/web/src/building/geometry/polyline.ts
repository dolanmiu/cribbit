import { distance, dot, lerp, normalise, sub, type Vec2 } from "./vec2";

/**
 * A line through two or more points. Walls, room outlines and nav blockers are
 * all paths, and distances along a path are how fittings and joints say where
 * on a wall they sit.
 */
export type Path = readonly Vec2[];

/** One straight piece of a path, with how far along the path it starts. */
type Span = {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly start: number;
  readonly length: number;
};

const spansOf = (path: Path): Span[] => {
  let start = 0;

  return path.slice(1).map((b, index) => {
    const a = path[index];
    const span = { a, b, start, length: distance(a, b) };

    start += span.length;

    return span;
  });
};

const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};

/** How far along a span of some length an offset along the whole path falls, from 0 to 1. */
const fraction = (span: Span, offset: number): number => {
  return clamp((offset - span.start) / span.length, 0, 1);
};

/**
 * The span an offset falls in, ignoring zero-length spans so a direction always
 * exists. Every path has some length, so there is always such a span.
 */
const spanAt = (path: Path, offset: number): Span => {
  const spans = spansOf(path).filter((span) => span.length > 0);

  return spans.find((span) => offset <= span.start + span.length) ?? spans[spans.length - 1];
};

export const pathLength = (path: Path): number => {
  return spansOf(path).reduce((total, span) => total + span.length, 0);
};

/** The point an offset along the path names, clamped to the path's ends. */
export const pointAlong = (path: Path, offset: number): Vec2 => {
  const span = spanAt(path, offset);

  return lerp(span.a, span.b, fraction(span, offset));
};

/** Which way the path runs at an offset, as a unit vector. */
export const directionAlong = (path: Path, offset: number): Vec2 => {
  const span = spanAt(path, offset);

  return normalise(sub(span.b, span.a));
};

/** The part of a path between two offsets, keeping every corner inside it. */
export const slicePath = (path: Path, from: number, to: number): Vec2[] => {
  const corners = spansOf(path)
    .filter((span) => span.start > from && span.start < to)
    .map((span) => span.a);

  return [pointAlong(path, from), ...corners, pointAlong(path, to)];
};

/** Where on a path is nearest a point: the offset there, that point, and how far away it is. */
export type PathHit = {
  readonly offset: number;
  readonly at: Vec2;
  readonly distance: number;
};

export const closestOnPath = (path: Path, point: Vec2): PathHit => {
  return spansOf(path)
    .map((span): PathHit => {
      const along = sub(span.b, span.a);
      const t =
        span.length > 0 ? clamp(dot(sub(point, span.a), along) / span.length ** 2, 0, 1) : 0;
      const at = lerp(span.a, span.b, t);

      return { offset: span.start + t * span.length, at, distance: distance(point, at) };
    })
    .reduce((best, hit) => (hit.distance < best.distance ? hit : best));
};

export const reversePath = (path: Path): Vec2[] => {
  return [...path].reverse();
};

/** Joins two paths where the first ends and the second starts, without doubling that point. */
export const joinPaths = (first: Path, second: Path): Vec2[] => {
  return [...first, ...second.slice(1)];
};

/** Twice the signed area of a closed outline: positive when it runs anticlockwise in x–z. */
const doubleArea = (outline: Path): number => {
  return outline.reduce((sum, point, index) => {
    const next = outline[(index + 1) % outline.length];

    return sum + point.x * next.z - next.x * point.z;
  }, 0);
};

/** The area an outline encloses, signed by which way round it runs. */
export const signedArea = (outline: Path): number => {
  return doubleArea(outline) / 2;
};
