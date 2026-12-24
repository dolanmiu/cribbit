import {
  type Material,
  MeshToonMaterial,
  type Vector2,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { footOf, townSize } from "../town/size";

/** A number the shaders read, shared by everything it's handed to. */
export type Dial = { value: number };

/** How a building is opened up to look in. */
export type Cut = {
  /** How far open it is, from shut at 0 to 1. */
  readonly opened: Dial;
  /** Where the middle of it is, over the ground, which says which of its walls are nearest you. */
  readonly middle: { readonly value: Vector2 };
};

const { far, near, wave } = townSize.opened;

/** The top of the ground floor, over which everything folds away. */
const ceiling = footOf(1) - townSize.sliver;

/** How far a wall comes up past the top drawn on it, whose straight pieces cut across the curve, so no gap shows between. */
const proud = 0.012;

/**
 * How high the cut through a wall is at a place along it, once it has sunk
 * there from over the ceiling. A wall at the back is cut just under that, and
 * one between you and its rooms just under the window sills, sinking and rising
 * as the view goes round, level all along since it goes by the whole building.
 * Where the two meet, the cut has come down off the
 * back one by the corner, so there's never a step in it, and all along it waves
 * up and down by where in the meadow it is, so it follows on round every corner.
 */
const cutAt = (back: number) => /* glsl */ `
uniform float opened;
uniform vec2 middle;

float inTheWay(vec2 looking, vec2 toEye) {
  return smoothstep(0.08, 0.3, dot(looking, toEye));
}

float cutAt(vec2 at, vec2 outward, vec4 meets, vec2 ends) {
  vec2 toEye = normalize(cameraPosition.xz - middle);
  vec2 low = vec2(inTheWay(meets.xy, toEye), inTheWay(meets.zw, toEye));
  vec2 reach = 1.0 - smoothstep(vec2(0.0), vec2(1.0), ends);
  float down = max(inTheWay(outward, toEye), max(low.x * reach.x, low.y * reach.y));
  // Three ways across the ground, so whichever way a wall runs it goes over some of them.
  float waves = sin(dot(at, vec2(7.4, 1.1))) + sin(dot(at, vec2(-3.1, 6.3)) + 1.7)
    + sin(dot(at, vec2(-4.6, -5.7)) + 4.1);

  float cut = mix(${back.toFixed(3)}, ${near.toFixed(3)}, down) + waves * ${(wave / 2).toFixed(4)};

  return mix(${(ceiling + 0.2).toFixed(3)}, cut, smoothstep(0.4, 1.0, opened));
}
`;

const aboutWall = /* glsl */ `
varying vec2 vAt;
varying vec2 vOutward;
varying vec4 vMeets;
varying vec2 vEnds;
varying float vStands;
`;

const wallVertex = (back: number) => /* glsl */ `
attribute vec2 outward;
attribute vec4 meets;
attribute vec2 ends;
attribute float solid;
${aboutWall}
${cutAt(back)}
`;

const aboutThis = /* glsl */ `
vAt = position.xz;
vOutward = outward;
vMeets = meets;
vEnds = ends;
`;

const withCut = (shader: WebGLProgramParametersWithUniforms, cut: Cut): void => {
  shader.uniforms.opened = cut.opened;
  shader.uniforms.middle = cut.middle;
};

/**
 * Opens a building up, without ever showing the inside of what it's made of.
 * Everything upstairs folds down flat to the ceiling and away, block by block,
 * and then the ground floor's walls sink to the cut. A wall is drawn only as
 * far up as that. Whatever's fitted to one, such as a door, is pressed down to
 * it instead, so it still has a top; and what stands wholly over the cut isn't
 * drawn at all. `lid` is where the vertex shader keeps how high each counts as
 * standing, and `isLevel` cuts every wall as low as the ones nearest you.
 */
export const cutThrough = (
  shader: WebGLProgramParametersWithUniforms,
  cut: Cut,
  lid: string,
  isLevel = false,
): void => {
  const back = isLevel ? near : far;

  withCut(shader, cut);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${wallVertex(back)}`)
    .replace(
      "#include <project_vertex>",
      `${aboutThis}
if (${lid} > ${(ceiling - 0.01).toFixed(3)}) {
  float folded = 1.0 - smoothstep(0.0, 0.55, opened);
  float gone = 1.0 - smoothstep(0.4, 0.8, opened);
  vStands = -1000.0;
  transformed.y = ${ceiling.toFixed(3)} + (transformed.y - ${ceiling.toFixed(3)}) * folded;
  transformed.xz = spring.xy + (transformed.xz - spring.xy) * gone;
} else if (solid > 0.5) {
  vStands = max(transformed.y, ${lid});
} else {
  vStands = ${lid};
  transformed.y = min(transformed.y, cutAt(vAt, outward, meets, ends));
}
#include <project_vertex>`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", `#include <common>\n${aboutWall}\n${cutAt(back)}`)
    .replace(
      "#include <clipping_planes_fragment>",
      `#include <clipping_planes_fragment>
if (vStands > cutAt(vAt, vOutward, vMeets, vEnds) + ${proud.toFixed(3)}) discard;`,
    );
};

/**
 * What the tops of a building's walls are drawn with where they're cut through:
 * lifted to the cut, and left out over a doorway or a window the cut goes through.
 */
export const createCutTops = (cut: Cut): Material => {
  const tops = new MeshToonMaterial({ vertexColors: true });

  tops.onBeforeCompile = (shader) => {
    withCut(shader, cut);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${wallVertex(far)}\nvarying vec2 vHole;`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
${aboutThis}
vHole = uv;
vStands = cutAt(vAt, outward, meets, ends);
transformed.y = vStands;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nvarying float vStands;\nvarying vec2 vHole;`,
      )
      .replace(
        "#include <clipping_planes_fragment>",
        `#include <clipping_planes_fragment>
if (vStands > ${ceiling.toFixed(3)} || (vStands > vHole.x && vStands < vHole.y)) discard;`,
      );
  };
  tops.customProgramCacheKey = () => "town cut";

  return tops;
};
