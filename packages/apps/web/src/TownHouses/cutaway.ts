import {
  type Material,
  MeshToonMaterial,
  type Texture,
  type Vector2,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { townSize } from "../town/size";

/** A number the shaders read, shared by everything it's handed to. */
export type Dial = { value: number };

/** A pair of them. */
export type Dials = { readonly value: Vector2 };

/** How a building is opened up to look in. */
export type Cut = {
  /** How far open it is, from shut at 0 to 1. */
  readonly opened: Dial;
  /** The floor being looked at, which it's cut open from: what's below stays whole. Between two, the upper one is coming out. */
  readonly level: Dial;
  /** How high its back walls may stand, for when there'd be more behind them to see. */
  readonly crown: Dial;
  /** Where the middle of it is, over the ground, which says which of its walls are nearest you. */
  readonly middle: Dials;
  /** How high it goes, and how far out from its middle, both at the most. */
  readonly size: Dials;
  /** Its walls, as `wallTable` lays them out. */
  readonly walls: { value: Texture | null };
};

const { near, wave } = townSize.opened;

/** How far a wall comes up past the top drawn on it, whose straight pieces cut across the curve, so no gap shows between. */
const proud = 0.012;

/** How far either side of its middle the cut slopes, as it passes through a building opening up. */
const slope = 0.45;

/** How much of the waves in a cut there is in the front of it as it passes. */
const ragged = 0.07;

/** Come down this far, the cut is where it stays. */
const settled = "0.999";

/** What's worked out for each corner, and handed on to every spot between. */
const about = /* glsl */ `
varying vec2 vAt;
varying vec2 vOutward;
varying vec2 vEnds;
/** How high its own wall is cut at the back, and how high those at its two ends are, wherever they are. */
varying vec3 vTops;
/** 1 for what's cut through, how far out the floor it's on has come, and how far its storey is below the one being looked at. */
varying vec3 vHolds;
`;

/**
 * How high the cut through a building is at a place over the ground. A wall at
 * the back is cut just under its topmost ceiling, and one between you and the
 * rooms just under the window sills of the floor you're looking at,
 * sinking and rising as the view goes round, level all along since it goes by
 * the whole building. Where one meets another it has come down to it by the
 * corner, so there's never a step in the cut, and all along it waves up and
 * down by where in the meadow it is, so it follows on round every corner.
 *
 * As a building opens, that's true first of what's nearest you, and then
 * further and further back, with the cut sloping up from there over what's
 * still whole. So nothing in it ever moves or changes shape: it's only cut
 * away. A floor upstairs, and whatever stands on nothing else, comes out from
 * the back towards you as you look up to it, and goes the way it came.
 */
const cutAt = /* glsl */ `
uniform float opened;
uniform float level;
uniform vec2 middle;
uniform vec2 size;

float inTheWay(vec2 looking, vec2 toEye) {
  return smoothstep(0.08, 0.3, dot(looking, toEye));
}

float sill() {
  return level * ${townSize.storey.toFixed(3)} + ${near.toFixed(3)};
}

vec2 toTheEye() {
  return normalize(cameraPosition.xz - middle);
}

/** How high the cut is, how much of the way it has come down to where it stays, and 1 where its floor hasn't come out to. */
vec3 cutAt(vec2 at, vec2 outward, vec2 ends, vec3 tops, vec3 holds) {
  if (opened <= 0.0) {
    return vec3(1000.0, 0.0, 0.0);
  }

  vec2 toEye = toTheEye();
  float own = mix(tops.x, sill(), inTheWay(outward, toEye));
  vec2 reach = 1.0 - smoothstep(vec2(0.0), vec2(1.0), ends);
  float cut = min(mix(own, min(own, tops.y), reach.x), mix(own, min(own, tops.z), reach.y));
  // Three ways across the ground, so whichever way a wall runs it goes over some of them.
  float waves = sin(dot(at, vec2(7.4, 1.1))) + sin(dot(at, vec2(-3.1, 6.3)) + 1.7)
    + sin(dot(at, vec2(-4.6, -5.7)) + 4.1);
  float whole = mix(cut + waves * ${(wave / 2).toFixed(4)}, size.x, holds.z);

  float beyond = size.y + ${(slope + ragged * 3).toFixed(3)};
  float away = dot(at - middle, toEye) + waves * ${ragged.toFixed(3)};
  float front = mix(beyond, -beyond, opened);
  float passed = smoothstep(front - ${slope.toFixed(3)}, front + ${slope.toFixed(3)}, away);
  float gone = step(0.5, passed) * step(mix(-beyond, beyond, holds.y) + 0.001, away);

  return vec3(mix(size.x, whole, passed), passed, gone);
}
`;

/** Which column of a table of walls each storey that might be looked at starts from. */
const firstStorey = 1;

/** The tables' columns, for whoever fills them in. */
export const wallColumns = { itself: 0, firstStorey } as const;

const wallVertex = (isLevel: boolean) => /* glsl */ `
uniform float crown;
uniform highp sampler2D walls;
attribute vec2 outward;
attribute vec2 ends;
/** 1 for what's cut through, the storey it belongs to, and the row its wall has in the table. */
attribute vec3 cuts;
${about}
${cutAt}

/** How high the walls at either end of one are cut, with one storey looked at. */
vec2 nextTops(int row, float storey, vec2 toEye) {
  vec4 next = texelFetch(walls, ivec2(${firstStorey} + int(storey), row), 0);
  vec2 looking = cos(next.xy) * toEye.x + sin(next.xy) * toEye.y;

  return mix(min(next.zw, vec2(crown)), vec2(sill()), smoothstep(0.08, 0.3, looking));
}

void aboutThis() {
  int row = int(cuts.z + 0.5);
  vec4 itself = texelFetch(walls, ivec2(0, row), 0);

  vAt = position.xz;
  vOutward = outward;
  vEnds = ends;
  vTops = ${
    isLevel
      ? "vec3(sill())"
      : `vec3(
    min(itself.x, crown),
    mix(nextTops(row, floor(level), toTheEye()), nextTops(row, ceil(level), toTheEye()), fract(level))
  )`
  };
  vHolds = vec3(
    cuts.x,
    itself.y < 0.5 ? 1.0 : clamp(level - itself.y + 1.0, 0.0, 1.0),
    clamp(level - cuts.y, 0.0, 1.0)
  );
}
`;

const withCut = (shader: WebGLProgramParametersWithUniforms, cut: Cut): void => {
  Object.assign(shader.uniforms, cut);
};

/**
 * Opens a building up. Everything is drawn only as far up as the cut, and the
 * backs of walls, floors and roofs only while there's a cut to see them
 * through. Once the cut has settled, whatever's fitted to a wall, such as a
 * door, is pressed down to it instead, so it has a top like the wall's own; and
 * what stands wholly over the cut isn't drawn at all. `lid` is where the vertex
 * shader keeps how high each counts as standing, and `isLevel` cuts every wall
 * as low as the ones nearest you, for their shadows, which are cast by backs
 * alone.
 */
export const cutThrough = (
  shader: WebGLProgramParametersWithUniforms,
  cut: Cut,
  lid: string,
  isLevel = false,
): void => {
  withCut(shader, cut);
  shader.vertexShader = shader.vertexShader
    .replace(
      "#include <common>",
      `#include <common>\n${wallVertex(isLevel)}\nvarying vec2 vStands;`,
    )
    .replace(
      "#include <project_vertex>",
      `aboutThis();
vStands = vec2(${lid}, max(transformed.y, ${lid}));
if (vHolds.x < 0.5) {
  vec3 cut = cutAt(vAt, vOutward, vEnds, vTops, vHolds);
  if (cut.y > ${settled}) transformed.y = min(transformed.y, cut.x);
}
#include <project_vertex>`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${about}\n${cutAt}\nvarying vec2 vStands;`)
    .replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
${isLevel ? "" : "if (!gl_FrontFacing && (vHolds.x < 0.5 || opened <= 0.0)) discard;"}
vec3 cut = cutAt(vAt, vOutward, vEnds, vTops, vHolds);
float stands = vHolds.x < 0.5 && cut.y > ${settled} ? vStands.x : vStands.y;
if (cut.z > 0.5 || stands > cut.x + ${proud.toFixed(3)}) discard;`,
    );
};

/**
 * What the tops of a building's walls are drawn with where they're cut through:
 * lifted to the cut, and left out where that isn't in their own storey, or is
 * in a doorway or a window.
 */
export const createCutTops = (cut: Cut): Material => {
  const tops = new MeshToonMaterial({ vertexColors: true });

  tops.onBeforeCompile = (shader) => {
    withCut(shader, cut);
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>\n${wallVertex(false)}\nattribute vec3 landed;\nvarying vec2 vStands;\nvarying vec2 vHole;\nvarying float vFloor;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
aboutThis();
vHole = uv;
vFloor = max(0.0, landed.z);
vStands = cutAt(vAt, vOutward, vEnds, vTops, vHolds).xz;
transformed.y = vStands.x;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying vec2 vStands;\nvarying vec2 vHole;\nvarying float vFloor;`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
if (vStands.y > 0.5 || vStands.x < vFloor || vStands.x > vFloor + ${townSize.storey.toFixed(3)}) discard;
if (vStands.x > vHole.x && vStands.x < vHole.y) discard;`,
      );
  };
  tops.customProgramCacheKey = () => "town cut";

  return tops;
};
