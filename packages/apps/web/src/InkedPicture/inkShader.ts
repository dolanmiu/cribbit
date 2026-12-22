/** Covers the screen with one triangle, whatever camera draws it. */
export const inkVertexShader = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * Finishes the drawn meadow as an inked, tinted picture, from its colours and
 * its depths alone, so nothing in the scene has to know about it:
 *
 * - Ink: a flat face's depth, as the depth buffer keeps it, is a straight ramp
 *   across the screen, so wherever the ramp bends there's an edge. A sharp bend
 *   away is a crease or an outline; a bend towards is a corner things meet in,
 *   inked fainter.
 * - Reflections: each line of sight that meets the sea is followed up off it,
 *   back across the picture, until it runs into something already drawn there.
 * - Wash: shade leans to the sea's blue, light leans warm, and the corners of
 *   the picture darken.
 */
export const inkFragmentShader = /* glsl */ `
uniform sampler2D picture;
uniform highp sampler2D depths;
uniform vec2 pixel;
uniform float pixelSpread;
uniform float lineWidth;
uniform vec2 nearFar;
uniform float seaLevel;
uniform bool mirrors;
uniform vec2 island;
uniform float seconds;
uniform vec3 eye;
uniform mat4 toWorld;
uniform mat4 toScreen;
varying vec2 vUv;

const int mirrorSteps = 24;
const float mirrorTallest = 3.6;
const float mirrorDeepest = 1.8;
const vec3 inkColour = vec3(0.09, 0.15, 0.2);

float rawAt(vec2 at) {
  return texture2D(depths, at).r;
}

float awayOf(float raw) {
  return nearFar.x * nearFar.y / (nearFar.y - raw * (nearFar.y - nearFar.x));
}

vec3 worldAt(vec2 at) {
  vec4 world = toWorld * vec4(vec3(at, rawAt(at)) * 2.0 - 1.0, 1.0);
  return world.xyz / world.w;
}

float inkAt(vec2 at) {
  vec2 across = vec2(pixel.x * lineWidth, 0.0);
  vec2 up = vec2(0.0, pixel.y * lineWidth);
  float here = rawAt(at);
  float away = awayOf(here);
  // What a change in the raw depth is worth here, in pixels of the world, so near and far take one line.
  float worth = away * (nearFar.y - nearFar.x) / (nearFar.x * nearFar.y * pixelSpread * lineWidth);
  vec2 bend = vec2(
    rawAt(at + across) + rawAt(at - across) - 2.0 * here,
    rawAt(at + up) + rawAt(at - up) - 2.0 * here
  ) * worth;
  float outward = max(bend.x, bend.y);
  float inward = max(-bend.x, -bend.y);
  // A crease between two pixels bends each by its share, so a straight ramp keeps the line whole.
  float crease = clamp((outward - 0.4) / 1.9, 0.0, 1.0) * 0.5;
  float outline = smoothstep(4.0, 9.0, outward) * 0.42;
  float corner = clamp((inward - 0.5) / 2.0, 0.0, 1.0) * (1.0 - smoothstep(4.0, 8.0, inward)) * 0.3;
  return max(crease + outline, corner);
}

vec3 screenAt(vec3 world) {
  vec4 clip = toScreen * vec4(world, 1.0);
  return clip.xyz / clip.w * 0.5 + 0.5;
}

/** What the sea at "world" mirrors, and how clearly, from 0 for open sky. */
vec4 mirrored(vec3 world) {
  vec3 looking = normalize(world - eye);
  vec3 bounce = vec3(looking.x, -looking.y, looking.z);
  float reach = mirrorTallest / max(bounce.y, 0.12);
  float ripple = sin(world.x * 2.3 + world.z * 3.1 + seconds * 0.9) + sin(world.x * 5.7 - world.z * 4.3 - seconds * 1.3) * 0.5;
  vec3 from = world + vec3(1.0, 0.0, -1.0) * ripple * 0.022;
  // Only the island stands in the sea, so the stretch over it is all there is to follow, and most of the sea has none.
  vec2 oneSide = (-island - from.xz) / bounce.xz;
  vec2 otherSide = (island - from.xz) / bounce.xz;
  vec2 enters = min(oneSide, otherSide);
  vec2 leaves = max(oneSide, otherSide);
  float start = max(max(enters.x, enters.y), 0.0);
  float end = min(min(leaves.x, leaves.y), reach);

  if (start >= end) {
    return vec4(0.0);
  }

  float step = (end - start) / float(mirrorSteps);
  float before = start;

  for (int index = 1; index <= mirrorSteps; index++) {
    float along = start + float(index) * step;
    vec3 screen = screenAt(from + bounce * along);

    if (screen.y > 1.0 || screen.x < 0.0 || screen.x > 1.0 || screen.z > 1.0) {
      break;
    }

    float behind = awayOf(screen.z) - awayOf(rawAt(screen.xy));

    if (behind > 0.04 && behind < mirrorDeepest) {
      float near = before;
      float far = along;

      for (int halving = 0; halving < 5; halving++) {
        float middle = (near + far) * 0.5;
        vec3 there = screenAt(from + bounce * middle);

        if (awayOf(there.z) - awayOf(rawAt(there.xy)) > 0.04) {
          far = middle;
        } else {
          near = middle;
        }
      }

      vec2 hit = screenAt(from + bounce * far).xy;

      // Fades out at the sides, past which there's nothing drawn to mirror.
      float shown = smoothstep(0.0, 0.06, min(hit.x, 1.0 - hit.x));

      return vec4(texture2D(picture, hit).rgb, shown * (1.0 - far / reach));
    }

    before = along;
  }

  return vec4(0.0);
}

vec3 washed(vec3 colour, vec2 at) {
  float light = dot(colour, vec3(0.299, 0.587, 0.114));
  vec3 vivid = mix(vec3(light), colour, 1.12);
  vec3 tinted = vivid * mix(vec3(0.86, 0.97, 1.08), vec3(1.05, 1.01, 0.93), smoothstep(0.12, 0.72, light));
  float corner = smoothstep(0.35, 1.05, length((at - vec2(0.5, 0.54)) * vec2(1.15, 1.05)));
  return tinted * mix(vec3(1.0), vec3(0.6, 0.7, 0.76), corner);
}

void main() {
  vec3 colour = texture2D(picture, vUv).rgb;
  float raw = rawAt(vUv);
  vec3 world = worldAt(vUv);
  bool isSky = raw >= 1.0;
  // Heights read back from the depths get rougher far out, where there's only sea.
  bool isSea = !isSky && abs(world.y - seaLevel) < 0.03 + max(awayOf(raw) - 90.0, 0.0) * 0.01;

  if (isSea && mirrors) {
    vec4 mirror = mirrored(world);
    vec3 underwater = mix(mirror.rgb, colour, 0.3) * vec3(0.66, 0.9, 0.95);
    colour = mix(colour, underwater, mirror.a * 0.72);
  }

  colour = linearToOutputTexel(vec4(colour, 1.0)).rgb;
  colour = washed(colour, vUv);

  if (!isSea && !isSky) {
    colour = mix(colour, inkColour, inkAt(vUv));
  }

  float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
  gl_FragColor = vec4(colour + grain / 200.0, 1.0);
}
`;
