import { Canvas } from "@react-three/fiber";
import { type KeyboardEvent, useCallback, useMemo, useState } from "react";

import {
  floorsUnder,
  onStorey,
  onTheirFloors,
  type PlacedFurniture,
  stairsOf,
  storeyOf,
  yardOf,
} from "@punktown/crib/ground";

import { BathBlurs } from "./BathBlurs/BathBlurs";
import { useBuildSounds } from "./building/sounds/useBuildSounds";
import { useBuildMode } from "./building/useBuildMode";
import { BuildLayer } from "./BuildLayer/BuildLayer";
import { BuyLayer } from "./BuyLayer/BuyLayer";
import { CameraRig } from "./camera/CameraRig";
import { eyeOf, homeOrbit, lens } from "./camera/orbit";
import { useCloseUp } from "./camera/useCloseUp";
import { useOrbitCamera } from "./camera/useOrbitCamera";
import { ChatBubbles } from "./ChatBubbles/ChatBubbles";
import { diningTables } from "./chats/tableTalk";
import type { OpenCrib } from "./crib/cribSnapshot";
import { useBuyMode } from "./furniture/useBuyMode";
import { InkedPicture } from "./InkedPicture/InkedPicture";
import { LifeHud } from "./LifeHud/LifeHud";
import type { HudMode } from "./LifeHud/ModeSwitch/ModeSwitch";
import { MeadowCritters, type PieceUsers } from "./MeadowCritters/MeadowCritters";
import type { Whereabout } from "./MeadowCritters/whereabouts";
import { buildKey, buyKeys, floorKeys } from "./meadowKeys";
import { MeadowScenery } from "./MeadowScenery/MeadowScenery";
import { useWaitingNotifications } from "./notifications/useWaitingNotifications";
import { SceneBoundary } from "./SceneBoundary/SceneBoundary";
import { Structures } from "./Structures/Structures";
import { TaskGarden } from "./TaskGarden/TaskGarden";
import { floorsInView } from "./TownHouses/floorsInView";
import { HouseWatch } from "./TownHouses/HouseWatch/HouseWatch";
import { createOpenHouses } from "./TownHouses/openHouses";
import { TownHouses } from "./TownHouses/TownHouses";

import "./isometric.css";

/** What a click in the meadow chose, whose card the tray raises in Live. */
type Chosen =
  | { readonly kind: "piece"; readonly id: string }
  | { readonly kind: "flower"; readonly taskId: string }
  | { readonly kind: "pet"; readonly petId: string };

/**
 * The full-screen meadow and its one floating tray, showing an open crib. It
 * only wires state together: the camera, build mode, buy mode and the HUD each
 * own their behaviour, and every change goes to the stored crib.
 */
export const IsometricRtsDemo = ({
  crib: stored,
  setClock,
  editPlan,
  restorePlan,
  queueTask,
  withdrawTask,
  tellTask,
  stopTask,
  undoTask,
  reviewTask,
  placeFurniture,
  moveFurniture,
  removeFurniture,
  setHosting,
  setTaskLimit,
  setMergeOnAccept,
  answerQuestion,
  addPlugin,
  removePlugin,
  writeBrief,
  editSchedule,
  limitFreeWill,
  writeMemory,
  orderGroceries,
  sendCritter,
  keepTank,
  buyPetSupplies,
  plant,
  takeOutPlant,
  adoptPet,
  renamePet,
  views,
  hires,
}: OpenCrib) => {
  // Wherever somebody else has taken a floor away, what stood on it is on the next one down.
  const furniture = useMemo(
    () => onTheirFloors(stored.home.town, stored.furniture),
    [stored.home.town, stored.furniture],
  );
  const crib = useMemo(() => ({ ...stored, furniture }), [stored, furniture]);

  useWaitingNotifications(crib);
  const [mode, setMode] = useState<HudMode>("live");
  const furnished = useMemo(
    () => floorsUnder(crib.home.town, crib.furniture),
    [crib.home.town, crib.furniture],
  );
  const build = useBuildMode(
    mode === "build",
    { home: crib.home, onEdit: editPlan, onRestore: restorePlan },
    furnished,
  );
  const sound = useBuildSounds(mode === "build", build.shown);
  const household = crib.critters.length;
  const yard = useMemo(
    () => yardOf(build.home, crib.furniture, household),
    [build.home, crib.furniture, household],
  );
  const buy = useBuyMode(mode === "buy", crib, {
    placeFurniture,
    moveFurniture,
    removeFurniture,
  });

  // The main button builds in Build and puts down whatever's in hand in Buy; otherwise it turns the view.
  const camera = useOrbitCamera({
    mainTurns: mode === "live" || (mode === "buy" && buy.held === null),
    onTwoFingers: build.cancel,
  });

  // The piece, flower or pet whose card is open, in Live; it closes if the thing goes.
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const choosePiece = useCallback(
    (piece: PlacedFurniture) => setChosen({ kind: "piece", id: piece.id }),
    [],
  );
  const chooseFlower = useCallback((taskId: string) => setChosen({ kind: "flower", taskId }), []);
  const choosePet = useCallback((petId: string) => setChosen({ kind: "pet", petId }), []);
  // The critter whose card shows when no piece's or flower's does.
  const [critter, setCritter] = useState<string | null>(null);
  const closeCard = useCallback(() => setChosen(null), []);
  // Who the meadow has using each piece, for a piece's card to say who's in it.
  const [users, setUsers] = useState<PieceUsers>(() => new Map());
  // The speech bubbles up over the meadow, which keeps each over its critter's head.
  const bubbles = useMemo(() => new Map<string, HTMLElement>(), []);
  // Where everyone has got to, for a house to open up when someone goes in.
  const whereabouts = useMemo(() => new Map<string, Whereabout>(), []);
  const closeUpOn = useCloseUp({
    comeCloserTo: camera.comeCloserTo,
    home: build.home,
    whereabouts,
  });
  const live = mode === "live";
  // The view stays put for whoever's building or furnishing.
  const chooseCritter = useCallback(
    (critterId: string) => {
      setChosen(null);
      setCritter(critterId);

      if (live) {
        closeUpOn(critterId);
      }
    },
    [closeUpOn, live],
  );
  const [houses] = useState(createOpenHouses);
  const inView = useMemo(() => floorsInView(build.home, houses), [build.home, houses]);
  const { flights } = stairsOf(build.shown, crib.furniture);
  // The blurs over critters in the shower or the bath, which the meadow keeps over each.
  const blurs = useMemo(() => new Map<string, HTMLElement>(), []);
  const piece =
    live && chosen?.kind === "piece"
      ? (crib.furniture.find(({ id }) => id === chosen.id) ?? null)
      : null;
  const flower =
    live && chosen?.kind === "flower" && crib.tasks.some(({ id }) => id === chosen.taskId)
      ? chosen.taskId
      : null;
  const pet =
    live && chosen?.kind === "pet" && crib.pets.some(({ id }) => id === chosen.petId)
      ? chosen.petId
      : null;

  const handleModeChange = (nextMode: HudMode) => {
    build.cancel();
    buy.cancel();
    setChosen(null);
    setMode(nextMode);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const buyKey = mode === "buy" ? buyKeys[event.key] : undefined;
    const floorsUp = mode === "buy" ? floorKeys[event.key] : undefined;
    const stepKey = mode === "build" ? buildKey(event) : null;

    if (event.key === "Escape") {
      build.cancel();
      buy.cancel();
      setChosen(null);
    } else if (buyKey !== undefined) {
      event.preventDefault();
      buy[buyKey]();
      return;
    } else if (floorsUp !== undefined) {
      event.preventDefault();
      buy.goToFloor(buy.floor + floorsUp);
      return;
    } else if (stepKey !== null) {
      event.preventDefault();
      build[stepKey]();
      return;
    }

    camera.stageHandlers.onKeyDown(event);
  };

  return (
    <main className="valley-demo">
      <section
        aria-label="Interactive isometric meadow"
        className="valley-stage"
        data-mode={mode}
        tabIndex={0}
        ref={camera.stage}
        {...camera.stageHandlers}
        onKeyDown={handleKeyDown}
      >
        <SceneBoundary
          fallback={
            <p className="valley-stage__undrawn">
              This browser can&apos;t draw the meadow, but its controls still work.
            </p>
          }
        >
          <Canvas
            aria-label="Isometric view of a small meadow"
            camera={{ position: eyeOf(homeOrbit), fov: lens, near: 1, far: 420 }}
            className="valley-stage__canvas"
            dpr={[1, 1.5]}
            flat
            gl={{ antialias: false }}
            shadows="percentage"
          >
            <MeadowScenery timeZone={crib.timeZone} town={build.shown.town} />
            <TownHouses
              flights={flights}
              onLevel={houses.reached}
              openingOf={houses.openingOf}
              timeZone={crib.timeZone}
              town={build.shown.town}
            />
            <Structures plan={build.shown.drawn} />
            <HouseWatch
              critter={critter}
              floor={buy.floor}
              home={build.home}
              houses={houses}
              mode={mode}
              piece={piece === null ? null : onStorey(piece.at, storeyOf(piece))}
              whereabouts={whereabouts}
            />
            <MeadowCritters
              clock={crib.clock}
              critters={crib.critters}
              furniture={crib.furniture}
              hooks={crib.hooks}
              boards={crib.boards}
              sheets={crib.sheets}
              tanks={crib.tanks}
              plantings={crib.plantings}
              chats={crib.chats}
              consults={crib.consults}
              bubbles={bubbles}
              blurs={blurs}
              lifted={buy.lifted}
              chosen={piece?.id ?? null}
              onPiece={live ? choosePiece : buy.onPickUp}
              onCritter={live ? chooseCritter : null}
              built={build.home}
              yard={yard}
              whereabouts={whereabouts}
              tasks={crib.tasks}
              briefs={crib.briefs}
              onUsers={setUsers}
              pets={crib.pets}
              petStock={crib.petStock}
              onPet={live ? choosePet : null}
              inView={inView}
            />
            <TaskGarden
              at={yard.garden}
              chosen={flower}
              keepsakes={crib.keepsakes}
              onFlower={live ? chooseFlower : null}
              tasks={crib.tasks}
            />
            {build.onPointer !== null && (
              <BuildLayer
                ghost={build.ghost}
                onPointer={build.onPointer}
                paint={build.paint}
                town={build.shown.town}
              />
            )}
            {buy.onPointer !== null && <BuyLayer ghost={buy.ghost} onPointer={buy.onPointer} />}
            <CameraRig wishes={camera.wishes} />
            <InkedPicture />
          </Canvas>
        </SceneBoundary>
        <BathBlurs blurs={blurs} critters={crib.critters} />
        <ChatBubbles
          bubbles={bubbles}
          chats={crib.chats}
          consults={crib.consults}
          critters={crib.critters}
          freeWills={crib.freeWills}
          tables={diningTables(crib.furniture, users)}
        />
      </section>

      <LifeHud
        build={{ ...build, sound }}
        buy={buy}
        meadow={{
          crib,
          setClock,
          queueTask,
          withdrawTask,
          tellTask,
          stopTask,
          undoTask,
          reviewTask,
          setHosting,
          setTaskLimit,
          setMergeOnAccept,
          answerQuestion,
          addPlugin,
          removePlugin,
          writeBrief,
          editSchedule,
          limitFreeWill,
          writeMemory,
          orderGroceries,
          sendCritter,
          keepTank,
          buyPetSupplies,
          plant,
          takeOutPlant,
          adoptPet,
          renamePet,
          views,
          hires,
        }}
        mode={mode}
        onModeChange={handleModeChange}
        onRecentre={camera.recentre}
        chosen={{
          piece,
          using: piece === null ? [] : (users.get(piece.id) ?? []),
          flower,
          pet,
          critter,
          chooseCritter,
          close: closeCard,
        }}
        panStatus={camera.panStatus}
      />
    </main>
  );
};
