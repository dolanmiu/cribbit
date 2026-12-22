import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  DepthTexture,
  Float32BufferAttribute,
  HalfFloatType,
  Matrix4,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  type WebGLRenderer,
  WebGLRenderTarget,
} from "three";

import { meadowGround, quay } from "../MeadowScenery/sceneryLayout";
import { sceneLevels } from "../sceneLevels";
import { usePrefersReducedMotion } from "../usePrefersReducedMotion";
import { finishes, openingPace, type Pace, pacedBy } from "./finish";
import { inkFragmentShader, inkVertexShader } from "./inkShader";

/** How far the island reaches either side of the middle, which is as far as there's anything for the sea to mirror. */
const islandReach = new Vector2(meadowGround.width, meadowGround.depth)
  .multiplyScalar(0.5)
  .addScalar(quay.width + 0.2);

/** What the browser says it draws with: a graphics card, or the processor standing in for one. */
const rendererOf = (gl: WebGLRenderer): string => {
  const context = gl.getContext();
  const named = context.getExtension("WEBGL_debug_renderer_info");

  return String(context.getParameter(named?.UNMASKED_RENDERER_WEBGL ?? context.RENDERER));
};

/** The picture the meadow is drawn to before it's inked, and the sheet that inks it on screen. */
const createPress = () => {
  const target = new WebGLRenderTarget(1, 1, {
    depthTexture: new DepthTexture(1, 1),
    samples: finishes[0].samples,
    type: HalfFloatType,
  });
  const material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    fragmentShader: inkFragmentShader,
    uniforms: {
      picture: { value: target.texture },
      depths: { value: target.depthTexture },
      pixel: { value: new Vector2() },
      pixelSpread: { value: 1 },
      lineWidth: { value: 1 },
      nearFar: { value: new Vector2() },
      seaLevel: { value: sceneLevels.sea },
      mirrors: { value: true },
      island: { value: islandReach },
      seconds: { value: 0 },
      eye: { value: new Vector3() },
      toWorld: { value: new Matrix4() },
      toScreen: { value: new Matrix4() },
    },
    vertexShader: inkVertexShader,
  });
  const sheet = new BufferGeometry().setAttribute(
    "position",
    new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3),
  );
  const mesh = new Mesh(sheet, material);

  mesh.frustumCulled = false;

  return {
    target,
    material,
    page: new Scene().add(mesh),
    camera: new OrthographicCamera(),
    size: new Vector2(),
    dispose: () => {
      target.depthTexture?.dispose();
      target.dispose();
      material.dispose();
      sheet.dispose();
    },
  };
};

/**
 * Draws the meadow as an inked picture: outlines, the sea's reflections and a
 * warm and cool wash, laid over the finished scene each frame. Everything in
 * the meadow, whoever draws it, gets the same line without knowing about it.
 * It takes over drawing the canvas, so a canvas holds one, and it draws more
 * plainly on a computer that can't keep up.
 */
export const InkedPicture = () => {
  const press = useMemo(createPress, []);
  const pace = useRef<Pace>(null);
  const frame = useRef(0);
  const still = usePrefersReducedMotion();

  useEffect(() => () => press.dispose(), [press]);

  // Any priority over 0 tells the canvas that this draws it, after everything has moved.
  useFrame(({ gl, scene, camera, clock, viewport }, delta) => {
    if (!(camera instanceof PerspectiveCamera)) {
      gl.render(scene, camera);
      return;
    }

    const { target, material, page, size } = press;
    const { uniforms } = material;

    pace.current = pacedBy(pace.current ?? openingPace(rendererOf(gl)), delta);
    frame.current += 1;

    const { samples, sharpness, mirrors, drawnEvery, shadowsEvery } = finishes[pace.current.finish];

    // The canvas keeps what was last drawn on it through the frames between.
    if (frame.current % drawnEvery !== 0) {
      return;
    }

    if (target.samples !== samples) {
      // Made afresh, since the graphics card fixes how many samples it has.
      target.dispose();
      target.samples = samples;
    }

    const pixelRatio = viewport.dpr * sharpness;

    if (gl.getPixelRatio() !== pixelRatio) {
      gl.setPixelRatio(pixelRatio);
    }

    // Counted so the first drawing has its shadows.
    gl.shadowMap.autoUpdate = (frame.current / drawnEvery) % shadowsEvery === 1 % shadowsEvery;
    gl.getDrawingBufferSize(size);
    target.setSize(size.x, size.y);
    uniforms.mirrors.value = mirrors;
    camera.updateMatrixWorld();
    uniforms.pixel.value.set(1 / size.x, 1 / size.y);
    // How much wider the world a pixel covers gets with each unit further off.
    uniforms.pixelSpread.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / size.y;
    // Whole pixels, since a depth between two pixels would be one or the other.
    uniforms.lineWidth.value = Math.max(1, Math.round(pixelRatio));
    uniforms.nearFar.value.set(camera.near, camera.far);
    uniforms.seconds.value = still ? 0 : clock.elapsedTime;
    uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld);
    uniforms.toScreen.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    uniforms.toWorld.value.copy(uniforms.toScreen.value).invert();

    gl.setRenderTarget(target);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    gl.render(page, press.camera);
  }, 1);

  return null;
};
