import { Button } from "@cribbit/core/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@cribbit/core/ui/components/tooltip";

import type { BuildTool } from "../building/mode/buildTools";
import type { OpenCrib } from "../crib/cribSnapshot";
import { findCritter } from "../critters/critter";
import type { PlacedFurniture } from "../furniture/footprint";
import type { ShopMode } from "../furniture/useShopMode";
import { useMeadowLife } from "../meadowLife/useMeadowLife";
import { BuildPalette } from "./BuildPalette/BuildPalette";
import { CritterCard } from "./CritterCard/CritterCard";
import { CritterRoster } from "./CritterRoster/CritterRoster";
import { FlowerCard } from "./FlowerCard/FlowerCard";
import { RecentreIcon } from "./HudIcon";
import { MeadowClock } from "./MeadowClock/MeadowClock";
import { type HudMode, ModeSwitch } from "./ModeSwitch/ModeSwitch";
import { OptionsDialog } from "./OptionsDialog/OptionsDialog";
import { PieceCard } from "./PieceCard/PieceCard";
import { ShopPalette } from "./ShopPalette/ShopPalette";

import "./lifeHud.css";

/** What the camera is doing, as the HUD reports it to the visitor. */
export type PanStatus = "idle" | "panning" | "centred";

const panMessages: Record<PanStatus, string> = {
  idle: "Move to an edge or press WASD to pan",
  panning: "Camera panning",
  centred: "Camera centred",
};

/** What the tray needs to show and switch build tools. */
export type HudBuildControls = {
  tool: BuildTool;
  /** The active tool's hint, or why the pending change will not go ahead. */
  note: string;
  onToolChange: (tool: BuildTool) => void;
  /** Whether the player has building of their own to take back, or to do again. */
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

/** The shop as the tray drives it: the piece in hand, the line for the status, and what to do with it. */
export type HudShopControls = Pick<ShopMode, "held" | "note" | "choose" | "turn" | "putAway">;

/** The stored crib the tray brings to life, and the writes a player makes from it. */
export type HudMeadow = Pick<
  OpenCrib,
  | "crib"
  | "setClock"
  | "queueTask"
  | "withdrawTask"
  | "setHosting"
  | "answerQuestion"
  | "addPlugin"
  | "removePlugin"
>;

/**
 * What was clicked in the meadow, whose card shows in Live: a piece of
 * furniture, or the flower a finished task left, in place of the critter's;
 * otherwise the critter picked in the meadow or the roster.
 */
export type HudChosen = {
  readonly piece: PlacedFurniture | null;
  /** The finished task whose flower was clicked. */
  readonly flower: string | null;
  /** The critter picked last, or `null` before anyone is, for the first in the household. */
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
  shop: HudShopControls;
  chosen: HudChosen;
};

/** Build and Shop each say what to do next, or why the change in hand won't go. */
const getModeNote = (
  mode: HudMode,
  build: HudBuildControls,
  shop: HudShopControls,
): string | null => {
  const notes: Record<HudMode, string | null> = {
    live: null,
    build: build.note,
    shop: shop.note,
  };

  return notes[mode];
};

/**
 * The single floating tray over the full-screen meadow. It gathers everything a
 * life-sim keeps at hand, so the scene itself never needs other chrome. It runs
 * the meadow's life too, because the clock, roster and needs card all read it.
 */
export const LifeHud = ({
  meadow,
  panStatus,
  onRecentre,
  mode,
  onModeChange,
  build,
  shop,
  chosen,
}: LifeHudProps) => {
  const life = useMeadowLife(meadow.crib, meadow.setClock);
  const selected = findCritter(life.critters, chosen.critter ?? life.critters[0].id);
  const modeNote = getModeNote(mode, build, shop);
  const statusMessage =
    panStatus === "idle" && modeNote !== null ? modeNote : panMessages[panStatus];

  return (
    <TooltipProvider delay={250}>
      <section aria-label="Meadow controls" className="life-hud">
        <span className="life-hud__sample">POC · sample data</span>

        <CritterRoster
          critters={life.critters}
          onSelect={chosen.chooseCritter}
          selected={selected}
        />

        <div className="life-hud__place">
          <h1 className="life-hud__title">{meadow.crib.name}</h1>
          <MeadowClock minute={life.minute} onSpeedChange={life.setSpeed} speed={life.speed} />
          <p aria-live="polite" className="life-hud__status" role="status">
            {statusMessage}
          </p>
        </div>

        <div className="life-hud__controls">
          <div className="life-hud__buttons">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    aria-label="Recentre camera"
                    className="life-hud__round-button"
                    onClick={onRecentre}
                    size="icon-lg"
                    variant="outline"
                  />
                }
              >
                <RecentreIcon />
              </TooltipTrigger>
              <TooltipContent>Recentre camera</TooltipContent>
            </Tooltip>
            <OptionsDialog
              addPlugin={meadow.addPlugin}
              crib={meadow.crib}
              removePlugin={meadow.removePlugin}
              setHosting={meadow.setHosting}
            />
          </div>
          <ModeSwitch mode={mode} onModeChange={onModeChange} />
        </div>

        {mode === "live" && chosen.piece !== null && (
          <PieceCard
            crib={meadow.crib}
            onClose={chosen.close}
            onQueue={meadow.queueTask}
            piece={chosen.piece}
          />
        )}
        {mode === "live" && chosen.piece === null && chosen.flower !== null && (
          <FlowerCard crib={meadow.crib} onClose={chosen.close} taskId={chosen.flower} />
        )}
        {mode === "live" && chosen.piece === null && chosen.flower === null && (
          <CritterCard
            crib={meadow.crib}
            critter={selected}
            onAnswer={meadow.answerQuestion}
            onQueue={meadow.queueTask}
            onWithdraw={meadow.withdrawTask}
          />
        )}
        {mode === "build" && (
          <BuildPalette
            canRedo={build.canRedo}
            canUndo={build.canUndo}
            onRedo={build.onRedo}
            onToolChange={build.onToolChange}
            onUndo={build.onUndo}
            tool={build.tool}
          />
        )}
        {mode === "shop" && (
          <ShopPalette
            held={shop.held}
            onChoose={shop.choose}
            onPutAway={shop.putAway}
            onTurn={shop.turn}
          />
        )}
      </section>
    </TooltipProvider>
  );
};
