import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  getEdgePanDirection,
  getKeyboardPanDirection,
  panCamera,
  type PanDirection,
  type PointerPosition,
} from "./edgePan";

import "./isometric.css";

const treePositions = [
  { x: -9, z: -6, scale: 0.9, color: "#8fb899" },
  { x: -8, z: -2, scale: 1.1, color: "#9bc5a4" },
  { x: -6, z: -7, scale: 0.75, color: "#a9c8a4" },
  { x: 8, z: -6, scale: 0.8, color: "#9bb9a2" },
  { x: 10, z: -3, scale: 1, color: "#83ad96" },
  { x: 8, z: 7, scale: 0.85, color: "#9ebf9f" },
  { x: 5, z: 8, scale: 1.1, color: "#8bb79a" },
  { x: -9, z: 6, scale: 0.8, color: "#9fc79f" },
  { x: -6, z: 8, scale: 1, color: "#88b297" },
  { x: -10, z: 2, scale: 0.7, color: "#a6c59e" },
  { x: 10, z: 4, scale: 0.75, color: "#8bad92" },
  { x: 3, z: -8, scale: 0.9, color: "#a2c39e" },
  { x: -3, z: -8, scale: 0.8, color: "#93b99a" },
  { x: -10, z: -4, scale: 0.7, color: "#aac7a2" },
];

const flowerPositions = [
  { x: -4.5, z: 3.2, color: "#e98f9a" },
  { x: -3.8, z: 3.8, color: "#f1c96e" },
  { x: 4.1, z: 1.5, color: "#c992bd" },
  { x: 4.7, z: 1.9, color: "#f1c96e" },
  { x: -7, z: 1.2, color: "#e98f9a" },
  { x: 7, z: -1, color: "#c992bd" },
  { x: 5.2, z: 5.8, color: "#f1c96e" },
  { x: -4.2, z: -1.7, color: "#c992bd" },
];

const grassPatches = [
  { x: -3.8, z: -2.4, width: 2.8, depth: 1.8, color: "#b9d39a" },
  { x: 2.7, z: 3.8, width: 2.1, depth: 1.4, color: "#9fc696" },
  { x: -7.5, z: 3.1, width: 1.9, depth: 1.3, color: "#c6dba3" },
  { x: 7.6, z: 0, width: 1.9, depth: 1.4, color: "#b7d19b" },
  { x: 0.8, z: -7.2, width: 2.2, depth: 1.25, color: "#c6dba3" },
  { x: -2.7, z: 6.2, width: 2, depth: 1.3, color: "#b5d09c" },
];

const pathStones = [
  { x: -1.5, z: 1.6 },
  { x: -0.9, z: 2 },
  { x: -0.1, z: 2.2 },
  { x: 0.8, z: 2.1 },
  { x: 1.5, z: 1.6 },
  { x: 2.3, z: 0.9 },
  { x: 2.7, z: 0.1 },
];

interface CameraRigProps {
  pointerRef: RefObject<PointerPosition | null>;
  keyboardDirectionRef: RefObject<PanDirection | null>;
  resetRequestRef: RefObject<number>;
}

export function CameraRig({ pointerRef, keyboardDirectionRef, resetRequestRef }: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const size = useThree((state) => state.size);
  const lastResetRequestRef = useRef(resetRequestRef.current);

  useEffect(() => {
    camera.lookAt(0, 0, 0);
  }, [camera]);

  useFrame((_, delta) => {
    if (lastResetRequestRef.current !== resetRequestRef.current) {
      camera.position.x = 12;
      camera.position.y = 16;
      camera.position.z = 12;
      lastResetRequestRef.current = resetRequestRef.current;
    }

    const direction =
      keyboardDirectionRef.current ??
      getEdgePanDirection(pointerRef.current, size.width, size.height);

    panCamera(camera.position, direction, delta);
  });

  return null;
}

export function IsometricRtsDemo() {
  const pointerRef = useRef<PointerPosition | null>(null);
  const keyboardDirectionRef = useRef<PanDirection | null>(null);
  const resetRequestRef = useRef(0);
  const viewportSizeRef = useRef({ width: 0, height: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [hasReset, setHasReset] = useState(false);

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const pointer = {
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
    };

    pointerRef.current = pointer;
    viewportSizeRef.current = { width: bounds.width, height: bounds.height };
    setHasReset(false);
    setIsPanning(
      keyboardDirectionRef.current !== null ||
        getEdgePanDirection(pointer, bounds.width, bounds.height) !== null,
    );
  }

  function handlePointerLeave() {
    pointerRef.current = null;
    setIsPanning(keyboardDirectionRef.current !== null);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const direction = getKeyboardPanDirection(event.key);

    if (direction === null) {
      return;
    }

    event.preventDefault();
    keyboardDirectionRef.current = direction;
    setHasReset(false);
    setIsPanning(true);
  }

  function handleKeyUp(event: KeyboardEvent<HTMLElement>) {
    if (getKeyboardPanDirection(event.key) === null) {
      return;
    }

    keyboardDirectionRef.current = null;
    setIsPanning(
      getEdgePanDirection(
        pointerRef.current,
        viewportSizeRef.current.width,
        viewportSizeRef.current.height,
      ) !== null,
    );
  }

  function handleReset() {
    resetRequestRef.current += 1;
    pointerRef.current = null;
    keyboardDirectionRef.current = null;
    setIsPanning(false);
    setHasReset(true);
  }

  function handleBlur() {
    keyboardDirectionRef.current = null;
    pointerRef.current = null;
    setIsPanning(false);
  }

  return (
    <main className="valley-demo">
      <header className="field-note">
        <div>
          <h1>Mossbell Meadow</h1>
          <p>A tiny landscape to wander through.</p>
        </div>
        <span className="field-note__badge">POC · synthetic terrain</span>
      </header>

      <section
        aria-label="Interactive isometric meadow"
        className="valley-stage"
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        tabIndex={0}
      >
        <button className="valley-stage__reset" onClick={handleReset} type="button">
          Reset view
        </button>
        <Canvas
          aria-label="Isometric view of a small meadow"
          camera={{ position: [12, 16, 12], zoom: 32, near: 0.1, far: 100 }}
          className="valley-stage__canvas"
          dpr={[1, 1.5]}
          flat
          orthographic
          shadows="percentage"
        >
          <color attach="background" args={["#d7e9e9"]} />
          <fog attach="fog" args={["#d7e9e9", 30, 65]} />
          <ambientLight intensity={1.05} />
          <directionalLight castShadow intensity={1.8} position={[-6, 14, 9]} />

          <mesh position={[0, -1.05, 0]} receiveShadow rotation-x={-Math.PI / 2}>
            <planeGeometry args={[100, 100]} />
            <meshToonMaterial color="#b9dce0" />
          </mesh>

          <mesh castShadow position={[0, -0.45, 0]} receiveShadow>
            <boxGeometry args={[28, 0.75, 20]} />
            <meshToonMaterial color="#98c28d" />
          </mesh>

          {grassPatches.map((patch) => (
            <mesh
              key={`${patch.x}-${patch.z}`}
              position={[patch.x, -0.015, patch.z]}
              scale={[patch.width, 0.035, patch.depth]}
            >
              <sphereGeometry args={[1, 16, 8]} />
              <meshToonMaterial color={patch.color} />
            </mesh>
          ))}

          <mesh castShadow position={[-6.5, 0.6, -4.5]} scale={[3.7, 1.3, 3]}>
            <icosahedronGeometry args={[1, 1]} />
            <meshToonMaterial color="#b1ce98" />
          </mesh>
          <mesh castShadow position={[6.8, 0.45, 3.7]} scale={[2.8, 1.05, 2.5]}>
            <icosahedronGeometry args={[1, 1]} />
            <meshToonMaterial color="#bfd49b" />
          </mesh>
          <mesh castShadow position={[-7, 0.38, 4.7]} scale={[2, 0.72, 1.8]}>
            <icosahedronGeometry args={[1, 1]} />
            <meshToonMaterial color="#a9c98f" />
          </mesh>
          <mesh castShadow position={[2.8, 0.14, -5.3]} scale={[2.8, 0.14, 1.65]}>
            <sphereGeometry args={[1, 20, 12]} />
            <meshToonMaterial color="#8fc8d0" />
          </mesh>

          <mesh position={[-6.5, 1.04, -4.5]} rotation-x={Math.PI / 2} scale={[1.2, 1, 1]}>
            <torusGeometry args={[2.5, 0.025, 5, 64]} />
            <meshBasicMaterial color="#68896d" transparent opacity={0.72} />
          </mesh>
          <mesh position={[-6.5, 0.62, -4.5]} rotation-x={Math.PI / 2} scale={[1.2, 1, 1]}>
            <torusGeometry args={[2.1, 0.025, 5, 56]} />
            <meshBasicMaterial color="#eee2aa" transparent opacity={0.78} />
          </mesh>
          <mesh position={[6.8, 0.3, 3.7]} rotation-x={Math.PI / 2} scale={[1.08, 1, 1]}>
            <torusGeometry args={[1.8, 0.025, 5, 48]} />
            <meshBasicMaterial color="#789673" transparent opacity={0.68} />
          </mesh>

          <group position={[-1.8, -0.05, 0.2]}>
            <mesh castShadow position={[0, 0.62, 0]}>
              <boxGeometry args={[1.8, 1.2, 1.45]} />
              <meshToonMaterial color="#f0c4aa" />
            </mesh>
            <mesh castShadow position={[-0.36, 1.34, 0]} rotation-z={0.55}>
              <boxGeometry args={[0.98, 0.16, 1.72]} />
              <meshToonMaterial color="#c87f76" />
            </mesh>
            <mesh castShadow position={[0.36, 1.34, 0]} rotation-z={-0.55}>
              <boxGeometry args={[0.98, 0.16, 1.72]} />
              <meshToonMaterial color="#c87f76" />
            </mesh>
            <mesh position={[-0.48, 0.72, 0.74]}>
              <boxGeometry args={[0.32, 0.38, 0.08]} />
              <meshToonMaterial color="#8dbcc0" />
            </mesh>
            <mesh position={[0.48, 0.72, 0.74]}>
              <boxGeometry args={[0.32, 0.38, 0.08]} />
              <meshToonMaterial color="#8dbcc0" />
            </mesh>
            <mesh position={[0, 0.38, 0.76]}>
              <boxGeometry args={[0.34, 0.62, 0.08]} />
              <meshToonMaterial color="#9d7663" />
            </mesh>
          </group>

          <group position={[4.2, -0.03, 0.4]} scale={1.18}>
            <mesh castShadow position={[0, 0.3, 0]}>
              <sphereGeometry args={[0.42, 12, 8]} />
              <meshToonMaterial color="#f0e8d6" />
            </mesh>
            <mesh castShadow position={[0, 0.65, 0.08]}>
              <sphereGeometry args={[0.29, 12, 8]} />
              <meshToonMaterial color="#f7efe0" />
            </mesh>
            <mesh castShadow position={[-0.14, 1.02, 0.03]} rotation-z={-0.12}>
              <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
              <meshToonMaterial color="#f7efe0" />
            </mesh>
            <mesh castShadow position={[0.14, 1.02, 0.03]} rotation-z={0.12}>
              <capsuleGeometry args={[0.1, 0.42, 4, 8]} />
              <meshToonMaterial color="#f7efe0" />
            </mesh>
            <mesh position={[-0.1, 0.69, 0.34]}>
              <sphereGeometry args={[0.035, 8, 6]} />
              <meshBasicMaterial color="#53675b" />
            </mesh>
            <mesh position={[0.1, 0.69, 0.34]}>
              <sphereGeometry args={[0.035, 8, 6]} />
              <meshBasicMaterial color="#53675b" />
            </mesh>
            <mesh position={[0, 0.58, 0.36]}>
              <sphereGeometry args={[0.045, 8, 6]} />
              <meshBasicMaterial color="#dd9c9b" />
            </mesh>
          </group>

          {treePositions.map((tree) => (
            <group
              key={`${tree.x}-${tree.z}`}
              position={[tree.x, -0.05, tree.z]}
              scale={tree.scale * 1.2}
            >
              <mesh castShadow position={[0, 0.38, 0]}>
                <cylinderGeometry args={[0.11, 0.16, 0.76, 6]} />
                <meshToonMaterial color="#c28e71" />
              </mesh>
              <mesh castShadow position={[0, 0.98, 0]}>
                <coneGeometry args={[0.58, 1.08, 7]} />
                <meshToonMaterial color={tree.color} />
              </mesh>
              <mesh castShadow position={[0, 1.48, 0]}>
                <coneGeometry args={[0.4, 0.82, 7]} />
                <meshToonMaterial color={tree.color} />
              </mesh>
            </group>
          ))}

          {pathStones.map((stone, index) => (
            <mesh
              key={`${stone.x}-${stone.z}`}
              castShadow
              position={[stone.x, -0.02, stone.z]}
              rotation-y={index * 0.16}
            >
              <cylinderGeometry args={[0.34, 0.39, 0.1, 8]} />
              <meshToonMaterial color="#e2c99e" />
            </mesh>
          ))}

          {flowerPositions.map((flower) => (
            <group key={`${flower.x}-${flower.z}`} position={[flower.x, 0.02, flower.z]}>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.025, 0.035, 0.4, 5]} />
                <meshToonMaterial color="#6e9a76" />
              </mesh>
              <mesh position={[0, 0.42, 0]}>
                <sphereGeometry args={[0.17, 8, 6]} />
                <meshToonMaterial color={flower.color} />
              </mesh>
            </group>
          ))}

          <CameraRig
            keyboardDirectionRef={keyboardDirectionRef}
            pointerRef={pointerRef}
            resetRequestRef={resetRequestRef}
          />
        </Canvas>

        <div aria-hidden="true" className="valley-stage__edge-cues">
          <span className="edge-cue edge-cue--north" data-testid="edge-cue">
            <svg viewBox="0 0 24 24">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
          <span className="edge-cue edge-cue--east" data-testid="edge-cue">
            <svg viewBox="0 0 24 24">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
          <span className="edge-cue edge-cue--south" data-testid="edge-cue">
            <svg viewBox="0 0 24 24">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
          <span className="edge-cue edge-cue--west" data-testid="edge-cue">
            <svg viewBox="0 0 24 24">
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </span>
        </div>
        <div aria-hidden="true" className="valley-stage__map-note">
          A little world in progress
        </div>
        <p aria-live="polite" className="valley-stage__status" role="status">
          {isPanning ? "Camera panning" : hasReset ? "Camera centered" : "Move to an edge to pan"}
        </p>
      </section>

      <footer className="field-controls">
        <p>
          <span>Move your cursor to an edge</span>
          <span aria-hidden="true">·</span>
          <span>
            <kbd>W</kbd>
            <kbd>A</kbd>
            <kbd>S</kbd>
            <kbd>D</kbd> or arrow keys
          </span>
          <span>to pan</span>
        </p>
        <span className="field-controls__note">Illustrative scene · no gameplay data</span>
      </footer>
    </main>
  );
}
