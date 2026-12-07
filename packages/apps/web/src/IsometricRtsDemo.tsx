import { Canvas } from "@react-three/fiber";
import { type KeyboardEvent, useState } from "react";

import { meadowLot } from "./building/grid/lot";
import { useBuildMode } from "./building/useBuildMode";
import { BuildLayer } from "./BuildLayer/BuildLayer";
import { CameraRig } from "./CameraRig/CameraRig";
import { LifeHud } from "./LifeHud/LifeHud";
import type { HudMode } from "./LifeHud/ModeSwitch/ModeSwitch";
import { MeadowScenery } from "./MeadowScenery/MeadowScenery";
import { Structures } from "./Structures/Structures";
import { useCameraPan } from "./useCameraPan";

import "./isometric.css";

/**
 * The full-screen meadow and its one floating tray. It only wires state together:
 * the camera, build mode and the HUD each own their behaviour.
 */
export function IsometricRtsDemo() {
  const pan = useCameraPan();
  const [mode, setMode] = useState<HudMode>("live");
  const build = useBuildMode(meadowLot, mode === "build");

  function handleModeChange(nextMode: HudMode) {
    build.cancel();
    setMode(nextMode);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape") {
      build.cancel();
    }

    pan.stageHandlers.onKeyDown(event);
  }

  return (
    <main className="valley-demo">
      <section
        aria-label="Interactive isometric meadow"
        className="valley-stage"
        data-mode={mode}
        tabIndex={0}
        {...pan.stageHandlers}
        onKeyDown={handleKeyDown}
      >
        <Canvas
          aria-label="Isometric view of a small meadow"
          camera={{ position: [12, 16, 12], zoom: 32, near: 0.1, far: 100 }}
          className="valley-stage__canvas"
          dpr={[1, 1.5]}
          flat
          orthographic
          shadows="percentage"
        >
          <MeadowScenery />
          <Structures onWallEvent={build.onWallEvent} posts={build.posts} walls={build.walls} />
          {build.onGroundEvent !== null && (
            <BuildLayer lot={meadowLot} marker={build.marker} onGroundEvent={build.onGroundEvent} />
          )}
          <CameraRig {...pan.rigRefs} />
        </Canvas>
      </section>

      <LifeHud
        build={{ tool: build.tool, note: build.note, onToolChange: build.selectTool }}
        mode={mode}
        onModeChange={handleModeChange}
        onRecentre={pan.recentre}
        panStatus={pan.panStatus}
      />
    </main>
  );
}
