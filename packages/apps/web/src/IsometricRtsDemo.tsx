import { Canvas } from "@react-three/fiber";
import { type KeyboardEvent, useState } from "react";

import { meadowLot } from "./building/lot/lot";
import { useBuildMode } from "./building/useBuildMode";
import { BuildLayer } from "./BuildLayer/BuildLayer";
import { CameraRig } from "./CameraRig/CameraRig";
import type { OpenCrib } from "./crib/cribSnapshot";
import { LifeHud } from "./LifeHud/LifeHud";
import type { HudMode } from "./LifeHud/ModeSwitch/ModeSwitch";
import { MeadowCritters } from "./MeadowCritters/MeadowCritters";
import { MeadowScenery } from "./MeadowScenery/MeadowScenery";
import { Structures } from "./Structures/Structures";
import { useCameraPan } from "./useCameraPan";

import "./isometric.css";

/**
 * The full-screen meadow and its one floating tray, showing an open crib. It
 * only wires state together: the camera, build mode and the HUD each own their
 * behaviour, and every change goes to the stored crib.
 */
export function IsometricRtsDemo({ crib, setClock, editPlan, queueTask, withdrawTask }: OpenCrib) {
  const pan = useCameraPan();
  const [mode, setMode] = useState<HudMode>("live");
  const build = useBuildMode(meadowLot, mode === "build", { plan: crib.plan, onEdit: editPlan });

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
          <Structures onPointer={build.onPointer} view={build.view} />
          <MeadowCritters
            clock={crib.clock}
            critters={crib.critters}
            plan={crib.plan}
            tasks={crib.tasks}
          />
          {build.onPointer !== null && (
            <BuildLayer lot={meadowLot} marker={build.marker} onPointer={build.onPointer} />
          )}
          <CameraRig {...pan.rigRefs} />
        </Canvas>
      </section>

      <LifeHud
        build={{ tool: build.tool, note: build.note, onToolChange: build.selectTool }}
        meadow={{ crib, setClock, queueTask, withdrawTask }}
        mode={mode}
        onModeChange={handleModeChange}
        onRecentre={pan.recentre}
        panStatus={pan.panStatus}
      />
    </main>
  );
}
