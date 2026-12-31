import {
  BackSide,
  Color,
  DoubleSide,
  FrontSide,
  type Material,
  MeshDepthMaterial,
  MeshToonMaterial,
  RGBADepthPacking,
  Vector2,
  type WebGLProgramParametersWithUniforms,
} from "three";

import { type PatternName, patternPatches } from "../PatternMaterial/patterns";
import { townColours } from "../town/look/paints";
import { type Stuff, stuffs } from "../town/sheet/sheet";
import { createCutTops, type Cut, cutThrough, type Dial } from "./cutaway";

/**
 * What every part of a building does as it's drawn. A block that has just
 * landed starts squashed flat on its foot and springs up past its height and
 * back, and the building opens up as its `cut` says. It all happens on the
 * graphics card, so a town of any size costs no more to animate than one house.
 */
const springVertex = /* glsl */ `
attribute vec3 spring;
attribute vec3 landed;
uniform float now;
`;

const springUp = /* glsl */ `
{
  float since = max(0.0, now - landed.x);
  float full = 1.0 - landed.y * exp(-9.0 * since) * cos(17.0 * since);
  transformed.y = spring.z + (transformed.y - spring.z) * full;
  transformed.xz = spring.xy + (transformed.xz - spring.xy) * (1.0 + (1.0 - full) * 0.2);
}
`;

const withSpring = (
  shader: WebGLProgramParametersWithUniforms,
  now: Dial,
  cut: Cut,
  isLevel = false,
): void => {
  shader.uniforms.now = now;
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${springVertex}`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${springUp}`);
  cutThrough(shader, cut, "landed.z", isLevel);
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

/**
 * What's behind a face, seen only as the cut goes through what it's on: rafters
 * and boards under tiles or turf, and plaster or a fresh cut inside anything else.
 */
const withLining = (shader: WebGLProgramParametersWithUniforms, stuff: Stuff): void => {
  const { r, g, b } = new Color(
    stuff === "tiles" || stuff === "turf" ? townColours.timber : townColours.plaster,
  );

  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <lights_toon_fragment>",
    `if (!gl_FrontFacing) diffuseColor.rgb = vec3(${[r, g, b].map((light) => light.toFixed(4)).join()});
#include <lights_toon_fragment>`,
  );
};

/** What the whole town goes by: the time, in seconds, for springing, and how dark it is, up to 1. */
export type TownDials = { readonly now: Dial; readonly dark: Dial };

export type BuildingMaterials = {
  readonly drawn: Readonly<Record<Stuff, Material>>;
  /** What it casts its shadow with, which springs and opens as it does. */
  readonly shadow: Material;
  readonly cut: Cut;
  readonly dispose: () => void;
};

/** The pattern each thing a building is made of is laid in, if it has one. */
const patterns: Partial<Readonly<Record<Stuff, PatternName>>> = {
  brick: "brick",
  stone: "quayStone",
  tiles: "tiles",
  grass: "grass",
  turf: "grass",
  panels: "cells",
  paving: "paving",
  boards: "boards",
};

/** The materials of one building, going by the town's dials. Buildings share the programs behind them. */
export const createBuildingMaterials = ({ now, dark }: TownDials): BuildingMaterials => {
  const cut: Cut = {
    opened: { value: 0 },
    level: { value: 0 },
    crown: { value: 0 },
    middle: { value: new Vector2() },
    size: { value: new Vector2() },
    walls: { value: null },
  };
  const material = (stuff: Stuff): Material => {
    const toon = new MeshToonMaterial({
      vertexColors: true,
      side: stuff === "glass" ? FrontSide : DoubleSide,
      // As for anything seen from one side, or what it's made of would shade itself.
      shadowSide: BackSide,
    });
    const pattern = patterns[stuff];

    toon.onBeforeCompile = (shader) => {
      if (pattern !== undefined) {
        patternPatches[pattern].compile(shader);
      }

      if (stuff === "glass") {
        withLamplight(shader, dark);
      }

      withLining(shader, stuff);
      withSpring(shader, now, cut);
    };
    toon.customProgramCacheKey = () => `town ${stuff}`;

    return toon;
  };
  const drawn = Object.fromEntries(
    stuffs.map((stuff) => [stuff, stuff === "cut" ? createCutTops(cut) : material(stuff)]),
  ) as Record<Stuff, Material>;
  const shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });

  // All of an opened house's walls cast a low wall's shadow, so its rooms are lit.
  shadow.onBeforeCompile = (shader) => withSpring(shader, now, cut, true);
  shadow.customProgramCacheKey = () => "town shadow";

  return {
    drawn,
    shadow,
    cut,
    dispose: () => [...Object.values(drawn), shadow].forEach((each) => each.dispose()),
  };
};
