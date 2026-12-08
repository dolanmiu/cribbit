import { Canvas } from "@react-three/fiber";
import { type KeyboardEvent, useCallback, useState } from "react";

import { meadowLot } from "./building/lot/lot";
import { useBuildMode } from "./building/useBuildMode";
import { BuildLayer } from "./BuildLayer/BuildLayer";
import { CameraRig } from "./CameraRig/CameraRig";
import type { OpenCrib } from "./crib/cribSnapshot";
import type { PlacedFurniture } from "./furniture/footprint";
import { useShopMode } from "./furniture/useShopMode";
import { LifeHud } from "./LifeHud/LifeHud";
import type { HudMode } from "./LifeHud/ModeSwitch/ModeSwitch";
import { MeadowCritters } from "./MeadowCritters/MeadowCritters";
import { MeadowScenery } from "./MeadowScenery/MeadowScenery";
import { ShopLayer } from "./ShopLayer/ShopLayer";
import { Structures } from "./Structures/Structures";
import { useCameraPan } from "./useCameraPan";

import "./isometric.css";

/** What a key does to the piece in hand while the shop is open. */
const shopKeys: Readonly<Record<string, "turn" | "putAway">> = {
  r: "turn",
  R: "turn",
  Delete: "putAway",
  Backspace: "putAway",
};

/**
 * The full-screen meadow and its one floating tray, showing an open crib. It
 * only wires state together: the camera, build mode, the shop and the HUD each
 * own their behaviour, and every change goes to the stored crib.
 */
export function IsometricRtsDemo({
  crib,
  setClock,
  editPlan,
  queueTask,
  withdrawTask,
  placeFurniture,
  moveFurniture,
  removeFurniture,
}: OpenCrib) {
  const pan = useCameraPan();
  const [mode, setMode] = useState<HudMode>("live");
  const build = useBuildMode(meadowLot, mode === "build", { plan: crib.plan, onEdit: editPlan });
  const shop = useShopMode(meadowLot, mode === "shop", crib, {
    placeFurniture,
    moveFurniture,
    removeFurniture,
  });

  // The piece whose card is open, in Live; it closes if the piece is taken away.
  const [pieceId, setPieceId] = useState<string | null>(null);
  const choosePiece = useCallback((piece: PlacedFurniture) => setPieceId(piece.id), []);
  const closePiece = useCallback(() => setPieceId(null), []);
  const piece = mode === "live" ? (crib.furniture.find(({ id }) => id === pieceId) ?? null) : null;

  function handleModeChange(nextMode: HudMode) {
    build.cancel();
    shop.cancel();
    setPieceId(null);
    setMode(nextMode);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const shopKey = mode === "shop" ? shopKeys[event.key] : undefined;

    if (event.key === "Escape") {
      build.cancel();
      shop.cancel();
      setPieceId(null);
    } else if (shopKey !== undefined) {
      event.preventDefault();
      shop[shopKey]();
      return;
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
            furniture={crib.furniture}
            hooks={crib.hooks}
            lifted={shop.lifted}
            chosen={piece?.id ?? null}
            onPiece={mode === "live" ? choosePiece : shop.onPickUp}
            plan={crib.plan}
            tasks={crib.tasks}
          />
          {build.onPointer !== null && (
            <BuildLayer lot={meadowLot} marker={build.marker} onPointer={build.onPointer} />
          )}
          {shop.onPointer !== null && (
            <ShopLayer ghost={shop.ghost} lot={meadowLot} onPointer={shop.onPointer} />
          )}
          <CameraRig {...pan.rigRefs} />
        </Canvas>
      </section>

      <LifeHud
        build={{ tool: build.tool, note: build.note, onToolChange: build.selectTool }}
        shop={shop}
        meadow={{ crib, setClock, queueTask, withdrawTask }}
        mode={mode}
        onModeChange={handleModeChange}
        onRecentre={pan.recentre}
        piece={{ chosen: piece, close: closePiece }}
        panStatus={pan.panStatus}
      />
    </main>
  );
}
