import {
  type Material,
  MeshToonMaterial,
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
  /** How high its back walls may stand, for when there'd be more behind them to see. */
  readonly crown: Dial;
  /** Where the middle of it is, over the ground, which says which of its walls are nearest you. */
  readonly middle: Dials;
  /** How high it goes, and how far out from its middle, both at the most. */
  readonly size: Dials;
};

const { near, wave } = townSize.opened;

/** How far a wall comes up past the top drawn on it, whose straight pieces cut across the curve, so no gap shows between. */
const proud = 0.012;

/** How far either side of its middle the cut slopes, as it passes through a building opening up. */
const slope = 0.45;

/** How much of the waves in a cut there is in the front of it as it passes. */
const ragged = 0.07;

/**
 * How high the cut through a building is at a place over the ground. A wall at
 * the back is cut just under its topmost ceiling, and one between you and the
 * rooms just under the window sills, sinking and rising as the view goes round,
 * level all along since it goes by the whole building. Where one meets another
 * it has come down to it by the corner, so there's never a step in the cut, and
 * all along it waves up and down by where in the meadow it is, so it follows on
 * round every corner.
 *
 * As a building opens, that's true first of what's nearest you, and then
 * further and further back, with the cut sloping up from there over what's
 * still whole. So nothing in it ever moves or changes shape: it's only cut away.
 */
const cutAt = (isLevel: boolean) => /* glsl */ `
uniform float opened;
uniform float crown;
uniform vec2 middle;
uniform vec2 size;

float inTheWay(vec2 looking, vec2 toEye) {
  return smoothstep(0.08, 0.3, dot(looking, toEye));
}

/** How high the cut is, and how much of the way it has come down to where it stays. */
vec2 cutAt(vec2 at, vec2 outward, vec4 meets, vec2 ends, vec3 crowns) {
  if (opened <= 0.0) {
    return vec2(1000.0, 0.0);
  }

  vec2 toEye = normalize(cameraPosition.xz - middle);
  vec3 back = ${isLevel ? `vec3(${near.toFixed(3)})` : "min(crowns, vec3(crown))"};
  float own = mix(back.x, ${near.toFixed(3)}, inTheWay(outward, toEye));
  float before = mix(back.y, ${near.toFixed(3)}, inTheWay(meets.xy, toEye));
  float after = mix(back.z, ${near.toFixed(3)}, inTheWay(meets.zw, toEye));
  vec2 reach = 1.0 - smoothstep(vec2(0.0), vec2(1.0), ends);
  float cut = min(mix(own, min(own, before), reach.x), mix(own, min(own, after), reach.y));
  // Three ways across the ground, so whichever way a wall runs it goes over some of them.
  float waves = sin(dot(at, vec2(7.4, 1.1))) + sin(dot(at, vec2(-3.1, 6.3)) + 1.7)
    + sin(dot(at, vec2(-4.6, -5.7)) + 4.1);

  float beyond = size.y + ${(slope + ragged * 3).toFixed(3)};
  float front = mix(beyond, -beyond, opened);
  float passed = smoothstep(
    front - ${slope.toFixed(3)},
    front + ${slope.toFixed(3)},
    dot(at - middle, toEye) + waves * ${ragged.toFixed(3)}
  );

  return vec2(mix(size.x, cut + waves * ${(wave / 2).toFixed(4)}, passed), passed);
}
`;

const aboutWall = /* glsl */ `
varying vec2 vAt;
varying vec2 vOutward;
varying vec4 vMeets;
varying vec2 vEnds;
varying vec3 vCrowns;
varying float vSolid;
`;

const wallVertex = (isLevel: boolean) => /* glsl */ `
attribute vec2 outward;
attribute vec4 meets;
attribute vec2 ends;
attribute vec3 crowns;
attribute float solid;
${aboutWall}
${cutAt(isLevel)}
`;

const aboutThis = /* glsl */ `
vAt = position.xz;
vOutward = outward;
vMeets = meets;
vEnds = ends;
vCrowns = crowns;
vSolid = solid;
`;

const withCut = (
  shader: WebGLProgramParametersWithUniforms,
  { opened, crown, middle, size }: Cut,
): void => {
  Object.assign(shader.uniforms, { opened, crown, middle, size });
};

/** Come down this far, the cut is where it stays. */
const settled = "0.999";

/**
 * Opens a building up. Everything is drawn only as far up as the cut, and the
 * backs of walls, floors and roofs only while there's a cut to see them
 * through. Once the cut has settled, whatever's fitted to a wall, such as a
 * door, is pressed down to it instead, so it has a top like the wall's own; and
 * what stands wholly over the cut isn't drawn at all. `lid` is where the vertex shader keeps how high each counts as standing,
 * and `isLevel` cuts every wall as low as the ones nearest you, for
 * their shadows, which are cast by backs alone.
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
      `${aboutThis}
vStands = vec2(${lid}, max(transformed.y, ${lid}));
if (solid < 0.5) {
  vec2 cut = cutAt(vAt, outward, meets, ends, crowns);
  if (cut.y > ${settled}) transformed.y = min(transformed.y, cut.x);
}
#include <project_vertex>`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      "#include <common>",
      `#include <common>\n${aboutWall}\n${cutAt(isLevel)}\nvarying vec2 vStands;`,
    )
    .replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
${isLevel ? "" : "if (!gl_FrontFacing && (vSolid < 0.5 || opened <= 0.0)) discard;"}
vec2 cut = cutAt(vAt, vOutward, vMeets, vEnds, vCrowns);
float stands = vSolid < 0.5 && cut.y > ${settled} ? vStands.x : vStands.y;
if (stands > cut.x + ${proud.toFixed(3)}) discard;`,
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
        `#include <common>\n${wallVertex(false)}\nattribute vec3 landed;\nvarying float vStands;\nvarying vec2 vHole;\nvarying float vFloor;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
${aboutThis}
vHole = uv;
vFloor = max(0.0, landed.z);
vStands = cutAt(vAt, outward, meets, ends, crowns).x;
transformed.y = vStands;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying float vStands;\nvarying vec2 vHole;\nvarying float vFloor;`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
if (vStands < vFloor || vStands > vFloor + ${townSize.storey.toFixed(3)}) discard;
if (vStands > vHole.x && vStands < vHole.y) discard;`,
      );
  };
  tops.customProgramCacheKey = () => "town cut";

  return tops;
};
