import type { WebGLProgramParametersWithUniforms } from "three";

/** What a surface is laid in: courses of brick, uneven paving, floorboards, upright planks, cropped grass, or the cells of a solar panel. */
export type PatternName =
  | "brick"
  | "quayStone"
  | "paving"
  | "boards"
  | "tiles"
  | "planks"
  | "grass"
  | "leaves"
  | "cells"
  | "water";

/**
 * How each pattern tints a surface, as GLSL reading `at`, the place on the
 * surface in world units, and `base`, its colour. Bricks follow the surface's
 * own uvs, so they keep level and carry on round a curve; what lies on the
 * ground follows the world, so neighbouring patches meet without a seam.
 */
const tints: Readonly<Record<PatternName, { readonly on: "uv" | "world"; readonly tint: string }>> =
  {
    brick: { on: "uv", tint: "coursed(base, at, vec2(0.34, 0.156), 0.17, 0.3, 0.74)" },
    quayStone: { on: "uv", tint: "coursed(base, at, vec2(0.62, 0.23), 0.22, 0.42, 0.72)" },
    paving: { on: "world", tint: "crazed(base, at, 0.46, 0.2, 0.76)" },
    boards: { on: "world", tint: "coursed(base, at, vec2(1.3, 0.2), 0.16, 0.12, 0.8)" },
    tiles: { on: "uv", tint: "coursed(base, at, vec2(0.19, 0.15), 0.13, 0.16, 0.7)" },
    planks: { on: "uv", tint: "coursed(base, at.yx, vec2(9.0, 0.104), 0.14, 0.1, 0.6)" },
    grass: { on: "world", tint: "bladed(patched(base, at, 0.95, 0.07), at)" },
    water: { on: "world", tint: "patched(base, at, 0.7, 0.045)" },
    leaves: { on: "world", tint: "patched(base, at, 0.24, 0.16)" },
    cells: { on: "uv", tint: "celled(base, at, 0.092)" },
  };

/**
 * Every pattern gives each stone, board or tuft a shade of its own, which is
 * what makes a flat wall look laid by hand. Joints fade out once they're
 * thinner than a pixel, so far-off walls never shimmer.
 */
const helpers = /* glsl */ `
float patternHash(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

vec3 ownShade(vec3 base, vec2 cell, float vary, float hue) {
  float light = patternHash(cell) - 0.5;
  float warm = patternHash(cell + 41.7) - 0.5;
  return base * (1.0 + light * 2.0 * vary) * (1.0 + warm * hue * vec3(1.0, -0.2, -0.9));
}

float jointShade(float away, float deep, vec2 at, float smallest) {
  float pixel = max(length(dFdx(at)), length(dFdy(at)));
  float seen = 1.0 - smoothstep(0.14, 0.4, pixel / smallest);
  float joint = 1.0 - smoothstep(0.006, 0.006 + pixel, away);
  return 1.0 - joint * seen * (1.0 - deep);
}

vec3 coursed(vec3 base, vec2 at, vec2 size, float vary, float hue, float deep) {
  float course = floor(at.y / size.y);
  vec2 grid = vec2(at.x / size.x + 0.5 * mod(course, 2.0) + 0.24 * patternHash(vec2(course, 7.0)), at.y / size.y);
  vec2 inside = fract(grid);
  vec2 edge = min(inside, 1.0 - inside) * size;
  return ownShade(base, floor(grid), vary, hue) * jointShade(min(edge.x, edge.y), deep, at, size.y);
}

vec3 crazed(vec3 base, vec2 at, float size, float vary, float deep) {
  vec2 grid = at / size;
  vec2 home = floor(grid);
  float nearest = 9.0;
  float second = 9.0;
  vec2 stone = home;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 cell = home + vec2(float(x), float(y));
      vec2 middle = cell + 0.5 + 0.7 * (vec2(patternHash(cell), patternHash(cell + 19.3)) - 0.5);
      float away = distance(grid, middle);
      if (away < nearest) {
        second = nearest;
        nearest = away;
        stone = cell;
      } else {
        second = min(second, away);
      }
    }
  }
  return ownShade(base, stone, vary, 0.12) * jointShade((second - nearest) * size * 0.5, deep, at, size * 0.6);
}

/** Loose patches with no joints. The lawn covers most of the screen, so it looks in four cells rather than nine. */
vec3 patched(vec3 base, vec2 at, float size, float vary) {
  vec2 grid = at / size;
  vec2 home = floor(grid - 0.5);
  float nearest = 9.0;
  vec2 patchAt = home;
  for (int index = 0; index < 4; index++) {
    vec2 cell = home + vec2(float(index / 2), float(index - 2 * (index / 2)));
    vec2 away = grid - cell - 0.5 - 0.5 * (vec2(patternHash(cell), patternHash(cell + 19.3)) - 0.5);
    float far = dot(away, away);
    if (far < nearest) {
      nearest = far;
      patchAt = cell;
    }
  }
  return ownShade(base, patchAt, vary, 0.12);
}

/** Square cells between pale wires, which fade out before they're thinner than a pixel. */
vec3 celled(vec3 base, vec2 at, float size) {
  vec2 grid = at / size;
  vec2 inside = fract(grid);
  vec2 edge = min(inside, 1.0 - inside) * size;
  float pixel = max(length(dFdx(at)), length(dFdy(at)));
  float seen = 1.0 - smoothstep(0.16, 0.5, pixel / size);
  float wire = 1.0 - smoothstep(0.004, 0.004 + pixel, min(edge.x, edge.y));
  return mix(ownShade(base, floor(grid), 0.09, 0.06), vec3(0.72, 0.9, 0.98), wire * 0.5 * seen);
}

/** Sparse tufts of three blades, darker than the lawn, that come up as the camera does. */
vec3 bladed(vec3 base, vec2 at) {
  vec2 grid = at / 0.42;
  vec2 cell = floor(grid);
  float pixel = max(length(dFdx(at)), length(dFdy(at)));
  float seen = 1.0 - smoothstep(0.012, 0.034, pixel);

  if (seen <= 0.0 || patternHash(cell + 3.1) > 0.42) {
    return base;
  }

  vec2 root = 0.3 + 0.4 * vec2(patternHash(cell + 11.0), patternHash(cell + 23.0));
  vec2 from = (fract(grid) - root) * 0.42;
  vec2 tuft = vec2(from.x - from.y, -from.x - from.y) * 0.7071;
  float tall = clamp(tuft.y / 0.085, 0.0, 1.0);
  float lean = abs(abs(tuft.x) - 0.034 * tall * tall);
  float blade = min(lean, abs(tuft.x));
  float inside = step(0.0, tuft.y) * step(tuft.y, 0.085);
  float ink = (1.0 - smoothstep(0.005 * (1.2 - tall), 0.005 * (1.2 - tall) + pixel, blade)) * inside;
  return base * (1.0 - 0.3 * ink * seen);
}
`;

type Patch = {
  readonly compile: (shader: WebGLProgramParametersWithUniforms) => void;
  readonly key: () => string;
};

const patchFor = (name: PatternName): Patch => {
  const { on, tint } = tints[name];
  const place = on === "uv" ? "uv" : "(modelMatrix * vec4(position, 1.0)).xz";

  return {
    compile: (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vPatternAt;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>\nvPatternAt = ${place};`);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\nvarying vec2 vPatternAt;\n${helpers}`)
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          {
            vec3 base = diffuseColor.rgb;
            vec2 at = vPatternAt;
            diffuseColor.rgb = ${tint};
          }`,
        );
    },
    key: () => `pattern ${name}`,
  };
};

/** The shader change that lays each pattern, made once so every surface in it shares a program. */
export const patternPatches: Readonly<Record<PatternName, Patch>> = {
  brick: patchFor("brick"),
  quayStone: patchFor("quayStone"),
  paving: patchFor("paving"),
  boards: patchFor("boards"),
  tiles: patchFor("tiles"),
  planks: patchFor("planks"),
  grass: patchFor("grass"),
  leaves: patchFor("leaves"),
  cells: patchFor("cells"),
  water: patchFor("water"),
};
