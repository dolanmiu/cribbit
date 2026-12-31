import { useState } from "react";

import { TooltipProvider } from "@punktown/core/ui/components/tooltip";
import type { HomePlan, PlacedFurniture } from "@punktown/crib/ground";

import type { OpenCrib } from "../crib/cribSnapshot";
import { findCritter } from "../critters/critter";
import type { BuyMode } from "../furniture/useBuyMode";
import { useMeadowLife } from "../meadowLife/useMeadowLife";
import { type BuildControls, BuildPalette } from "./BuildPalette/BuildPalette";
import { BuyPalette } from "./BuyPalette/BuyPalette";
import { CritterCard } from "./CritterCard/CritterCard";
import { CritterRoster } from "./CritterRoster/CritterRoster";
import { headsFirst, teamHeads } from "./CritterRoster/teamHeads";
import { FlowerCard } from "./FlowerCard/FlowerCard";
import { RecentreIcon } from "./HudIcon";
import { type HudMode, ModeSwitch } from "./ModeSwitch/ModeSwitch";
import { OptionsDialog } from "./OptionsDialog/OptionsDialog";
import { OrgChart } from "./OrgChart/OrgChart";
import { OrgChartIcon } from "./OrgChart/OrgChartIcon";
import { PetCard } from "./PetCard/PetCard";
import { PieceCard } from "./PieceCard/PieceCard";
import { PlayPause } from "./PlayPause/PlayPause";
import { Purse } from "./Purse/Purse";
import { ShopButtons, type ShopName } from "./ShopButtons/ShopButtons";
import { ToolButton } from "./ToolButton/ToolButton";
import { useFoundTreasure } from "./useFoundTreasure";

import "./hudCard.css";
import "./hudSegments.css";
import "./lifeHud.css";

/** What the camera is doing, as the HUD reports it to the visitor. */
export type PanStatus = "idle" | "panning" | "centred";

/**
 * What the status line says while the camera moves. A still camera says
 * nothing, leaving the line to Build and Buy; how to move it is on the
 * Options dialog's Controls page instead.
 */
const panMessages: Record<PanStatus, string | null> = {
  idle: null,
  panning: "Camera panning",
  centred: "Camera centred",
};

/** Build mode as the tray drives it: what's in hand, and the line for the status. */
export type HudBuildControls = BuildControls & {
  /** What a click would do where the pointer is, or why it would do nothing. */
  readonly note: string;
};

/** Buy mode as the tray drives it: the piece in hand, the line for the status, and what to do with it. */
export type HudBuyControls = Pick<
  BuyMode,
  "held" | "note" | "choose" | "turn" | "putAway" | "floor" | "topFloor" | "goToFloor"
>;

/** The stored crib the tray brings to life, and the writes a player makes from it. */
export type HudMeadow = Pick<
  OpenCrib,
  | "crib"
  | "setClock"
  | "queueTask"
  | "withdrawTask"
  | "tellTask"
  | "stopTask"
  | "undoTask"
  | "reviewTask"
  | "setHosting"
  | "setTaskLimit"
  | "setMergeOnAccept"
  | "answerQuestion"
  | "addPlugin"
  | "removePlugin"
  | "writeBrief"
  | "editSchedule"
  | "limitFreeWill"
  | "writeMemory"
  | "hires"
  | "orderGroceries"
  | "sendCritter"
  | "keepTank"
  | "buyPetSupplies"
  | "plant"
  | "takeOutPlant"
  | "adoptPet"
  | "renamePet"
  | "views"
>;

/**
 * What was clicked in the meadow, whose card shows in Live: a piece of
 * furniture, the flower a finished task left, or a pet, in place of the
 * critter's; otherwise the critter picked in the meadow or the roster.
 */
export type HudChosen = {
  readonly piece: PlacedFurniture | null;
  /** The critters using the chosen piece now, by id, for its card to say who's in it. */
  readonly using: readonly string[];
  /** The finished task whose flower was clicked. */
  readonly flower: string | null;
  /** The pet clicked. */
  readonly pet: string | null;
  /** The critter picked last, or `null` before anyone is, for the first in the roster. */
  readonly critter: string | null;
  /** Picks a critter, closing any piece's or flower's card for its own. */
  readonly chooseCritter: (critterId: string) => void;
  readonly close: () => void;
};

type LifeHudProps = {
  meadow: HudMeadow;
  panStatus: PanStatus;
  onRecentre: () => void;
  mode: HudMode;
  onModeChange: (mode: HudMode) => void;
  build: HudBuildControls;
  buy: HudBuyControls;
  chosen: HudChosen;
};

/** What a new crib says, until there's somewhere to stand. */
const openSea = "It's all sea so far. Pick Build to raise some land";

/** Build and Buy each say what to do next, or why the change in hand won't go. */
const getModeNote = (
  mode: HudMode,
  { town }: HomePlan,
  build: HudBuildControls,
  buy: HudBuyControls,
): string | null => {
  const notes: Record<HudMode, string | null> = {
    live: [town.land, town.paths].every((plots) => Object.keys(plots).length === 0)
      ? openSea
      : null,
    build: build.note,
    buy: buy.note,
  };

  return notes[mode];
};

/**
 * The single floating tray over the full-screen meadow. It gathers everything a
 * life-sim keeps at hand, so the scene itself never needs other chrome. It runs
 * the meadow's life too, because pause and play, the roster and the needs card all read it.
 */
export const LifeHud = ({
  meadow,
  panStatus,
  onRecentre,
  mode,
  onModeChange,
  build,
  buy,
  chosen,
}: LifeHudProps) => {
  const life = useMeadowLife(meadow.crib, meadow.setClock);
  const heads = teamHeads(life.critters, meadow.crib.hires);
  const roster = headsFirst(life.critters, heads);
  const selected = findCritter(roster, chosen.critter ?? roster[0].id);
  const modeNote = getModeNote(mode, meadow.crib.home, build, buy);
  const found = useFoundTreasure(meadow.crib);
  const statusMessage = panMessages[panStatus] ?? modeNote ?? found;
  const [shop, setShop] = useState<ShopName | null>(null);
  const [charted, setCharted] = useState(false);
  const pet = meadow.crib.pets.find(({ id }) => id === chosen.pet) ?? null;
  const showsCritter = chosen.piece === null && chosen.flower === null && pet === null;

  return (
    <TooltipProvider delay={250}>
      <section aria-label="Meadow controls" className="life-hud">
        <CritterRoster
          critters={roster}
          heads={heads}
          onSelect={chosen.chooseCritter}
          selected={selected}
        />

        <div className="life-hud__place">
          <h1 className="life-hud__title" title={meadow.crib.name}>
            {meadow.crib.name}
          </h1>
          <div className="life-hud__tally">
            <PlayPause onSpeedChange={life.setSpeed} speed={life.speed} />
            <Purse acorns={meadow.crib.purse.acorns} />
          </div>
          <p aria-live="polite" className="life-hud__status" role="status">
            {statusMessage}
          </p>
        </div>

        <div className="life-hud__controls">
          <div className="life-hud__buttons">
            <ToolButton label="Recentre camera" onClick={onRecentre}>
              <RecentreIcon />
            </ToolButton>
            <ToolButton label="See who works for whom" onClick={() => setCharted(true)}>
              <OrgChartIcon />
            </ToolButton>
            <ShopButtons meadow={meadow} onShopChange={setShop} shop={shop} />
            <OptionsDialog
              addPlugin={meadow.addPlugin}
              crib={meadow.crib}
              removePlugin={meadow.removePlugin}
              setHosting={meadow.setHosting}
              setMergeOnAccept={meadow.setMergeOnAccept}
              setTaskLimit={meadow.setTaskLimit}
            />
          </div>
          <ModeSwitch mode={mode} onModeChange={onModeChange} />
        </div>
        <OrgChart
          chosen={selected.id}
          crib={meadow.crib}
          hires={meadow.hires}
          household={life.critters}
          onChoose={chosen.chooseCritter}
          onOpenChange={setCharted}
          open={charted}
        />

        {mode === "live" && chosen.piece !== null && (
          <PieceCard
            crib={meadow.crib}
            key={chosen.piece.id}
            onClose={chosen.close}
            onQueue={meadow.queueTask}
            household={life.critters}
            minute={life.minute}
            onSend={meadow.sendCritter}
            onKeepTank={meadow.keepTank}
            onPlant={meadow.plant}
            onPetShop={() => setShop("pets")}
            onShop={() => setShop("market")}
            onTakeOutPlant={meadow.takeOutPlant}
            piece={chosen.piece}
            sender={selected.id}
            using={chosen.using}
            views={meadow.views}
          />
        )}
        {mode === "live" && chosen.piece === null && chosen.flower !== null && (
          <FlowerCard crib={meadow.crib} onClose={chosen.close} taskId={chosen.flower} />
        )}
        {mode === "live" && chosen.piece === null && chosen.flower === null && pet !== null && (
          <PetCard
            key={pet.id}
            minute={life.minute}
            onClose={chosen.close}
            onPetShop={() => setShop("pets")}
            onRename={meadow.renamePet}
            pet={pet}
            petStock={meadow.crib.petStock}
          />
        )}
        {mode === "live" && showsCritter && (
          <CritterCard
            crib={meadow.crib}
            critter={selected}
            onAnswer={meadow.answerQuestion}
            onBrief={meadow.writeBrief}
            onSchedule={meadow.editSchedule}
            onFreeWill={meadow.limitFreeWill}
            onMemory={meadow.writeMemory}
            onQueue={meadow.queueTask}
            onTeam={() => setCharted(true)}
            onReview={meadow.reviewTask}
            onStop={meadow.stopTask}
            onUndo={meadow.undoTask}
            onTell={meadow.tellTask}
            onWithdraw={meadow.withdrawTask}
          />
        )}
        {mode === "build" && (
          <BuildPalette
            canRedo={build.canRedo}
            canUndo={build.canUndo}
            choosePaint={build.choosePaint}
            chooseShape={build.chooseShape}
            chooseTool={build.chooseTool}
            paint={build.paint}
            redo={build.redo}
            shape={build.shape}
            sound={build.sound}
            tool={build.tool}
            undo={build.undo}
          />
        )}
        {mode === "buy" && (
          <BuyPalette
            acorns={meadow.crib.purse.acorns}
            floor={buy.floor}
            held={buy.held}
            out={meadow.crib.furniture.map(({ kind }) => kind)}
            tallies={meadow.crib.tallies}
            onChoose={buy.choose}
            onGoToFloor={buy.goToFloor}
            onPutAway={buy.putAway}
            onTurn={buy.turn}
            topFloor={buy.topFloor}
          />
        )}
      </section>
    </TooltipProvider>
  );
};
