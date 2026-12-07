import { useState } from "react";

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
import { useMeadowLife } from "../meadowLife/useMeadowLife";
import { BuildPalette } from "./BuildPalette/BuildPalette";
import { CritterCard } from "./CritterCard/CritterCard";
import { CritterRoster } from "./CritterRoster/CritterRoster";
import { RecentreIcon } from "./HudIcon";
import { MeadowClock } from "./MeadowClock/MeadowClock";
import { type HudMode, ModeSwitch } from "./ModeSwitch/ModeSwitch";
import { OptionsDialog } from "./OptionsDialog/OptionsDialog";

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
};

/** The stored crib the tray brings to life, and the writes a player makes from it. */
export type HudMeadow = Pick<OpenCrib, "crib" | "setClock" | "queueTask" | "withdrawTask">;

type LifeHudProps = {
  meadow: HudMeadow;
  panStatus: PanStatus;
  onRecentre: () => void;
  mode: HudMode;
  onModeChange: (mode: HudMode) => void;
  build: HudBuildControls;
};

/** Shop says plainly that it is not ready, rather than doing nothing. */
function getModeNote(mode: HudMode, build: HudBuildControls): string | null {
  const notes: Record<HudMode, string | null> = {
    live: null,
    build: build.note,
    shop: "The shop hasn't opened yet",
  };

  return notes[mode];
}

/**
 * The single floating tray over the full-screen meadow. It gathers everything a
 * life-sim keeps at hand, so the scene itself never needs other chrome. It runs
 * the meadow's life too, because the clock, roster and needs card all read it.
 */
export function LifeHud({
  meadow,
  panStatus,
  onRecentre,
  mode,
  onModeChange,
  build,
}: LifeHudProps) {
  const life = useMeadowLife(meadow.crib, meadow.setClock);
  const [selectedId, setSelectedId] = useState(life.critters[0].id);
  const selected = findCritter(life.critters, selectedId);
  const modeNote = getModeNote(mode, build);
  const statusMessage =
    panStatus === "idle" && modeNote !== null ? modeNote : panMessages[panStatus];

  return (
    <TooltipProvider delay={250}>
      <section aria-label="Meadow controls" className="life-hud">
        <span className="life-hud__sample">POC · sample data</span>

        <CritterRoster critters={life.critters} onSelect={setSelectedId} selected={selected} />

        <div className="life-hud__place">
          <h1 className="life-hud__title">Mossbell Meadow</h1>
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
            <OptionsDialog crib={meadow.crib} />
          </div>
          <ModeSwitch mode={mode} onModeChange={onModeChange} />
        </div>

        {mode === "live" && (
          <CritterCard
            crib={meadow.crib}
            critter={selected}
            onQueue={meadow.queueTask}
            onWithdraw={meadow.withdrawTask}
          />
        )}
        {mode === "build" && <BuildPalette onToolChange={build.onToolChange} tool={build.tool} />}
      </section>
    </TooltipProvider>
  );
}
