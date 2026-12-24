import {
  type Material,
  MeshDepthMaterial,
  MeshToonMaterial,
  RGBADepthPacking,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { type PatternName, patternPatches } from "../PatternMaterial/patterns";
import { type Stuff, stuffs } from "../town/sheet/sheet";

/** A number the shaders read, shared by everything it's handed to. */
export type Dial = { value: number };

/**
 * What every part of a building does as it's drawn. A block that has just
 * landed starts squashed flat on its foot and springs up past its height and
 * back, and nothing over the building's `cut` is drawn, which is how one opens
 * up. Both happen on the graphics card, so a town of any size costs no more to
 * animate than one house.
 */
const springVertex = /* glsl */ `
attribute vec3 spring;
attribute vec3 landed;
uniform float now;
varying float vHigh;
`;

const springUp = /* glsl */ `
{
  float since = max(0.0, now - landed.x);
  float full = 1.0 - landed.y * exp(-9.0 * since) * cos(17.0 * since);
  transformed.y = spring.z + (transformed.y - spring.z) * full;
  transformed.xz = spring.xy + (transformed.xz - spring.xy) * (1.0 + (1.0 - full) * 0.2);
  vHigh = max(transformed.y, landed.z);
}
`;

const withSpring = (shader: WebGLProgramParametersWithUniforms, now: Dial, cut: Dial): void => {
  shader.uniforms.now = now;
  shader.uniforms.cut = cut;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${springVertex}`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${springUp}`);
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vHigh;\nuniform float cut;")
    .replace(
      "#include <clipping_planes_fragment>",
      "#include <clipping_planes_fragment>\nif (vHigh > cut) discard;",
    );
};

/** Lights the glass from behind by how dark it's getting, as warmly as a lamp. */
const withLamplight = (shader: WebGLProgramParametersWithUniforms, dark: Dial): void => {
  shader.uniforms.dark = dark;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nvarying float vLit;")
    .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLit = uv.x;");
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", "#include <common>\nvarying float vLit;\nuniform float dark;")
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
diffuseColor.rgb *= 1.0 - 0.75 * dark * vLit;
totalEmissiveRadiance += vec3(1.0, 0.62, 0.22) * 0.95 * dark * vLit;`,
    );
};

/** What the whole town goes by: the time, in seconds, for springing, and how dark it is, up to 1. */
export type TownDials = { readonly now: Dial; readonly dark: Dial };

export type BuildingMaterials = {
  readonly drawn: Readonly<Record<Stuff, Material>>;
  /** What it casts its shadow with, which springs and opens as it does. */
  readonly shadow: Material;
  /** How high the building is drawn to. */
  readonly cut: Dial;
  readonly dispose: () => void;
};

/** The pattern each thing a building is made of is laid in, if it has one. */
const patterns: Partial<Readonly<Record<Stuff, PatternName>>> = {
  brick: "brick",
  stone: "quayStone",
  tiles: "tiles",
  grass: "grass",
  paving: "paving",
  boards: "boards",
};

/** The materials of one building, going by the town's dials. Buildings share the programs behind them. */
export const createBuildingMaterials = ({ now, dark }: TownDials): BuildingMaterials => {
  const cut: Dial = { value: Infinity };
  const material = (stuff: Stuff): Material => {
    const toon = new MeshToonMaterial({ vertexColors: true });
    const pattern = patterns[stuff];

    toon.onBeforeCompile = (shader) => {
      if (pattern !== undefined) {
        patternPatches[pattern].compile(shader);
      }

      if (stuff === "glass") {
        withLamplight(shader, dark);
      }

      withSpring(shader, now, cut);
    };
    toon.customProgramCacheKey = () => `town ${stuff}`;

    return toon;
  };
  const drawn = Object.fromEntries(stuffs.map((stuff) => [stuff, material(stuff)])) as Record<
    Stuff,
    Material
  >;
  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });

  shadow.onBeforeCompile = (shader) => withSpring(shader, now, cut);
  shadow.customProgramCacheKey = () => "town shadow";

  return {
    drawn,
    shadow,
    cut,
    dispose: () => [...Object.values(drawn), shadow].forEach((each) => each.dispose()),
  };
};
