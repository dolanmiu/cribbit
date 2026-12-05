import { useState } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@cribbit/core/ui/components/tooltip";

import { AgentRoster } from "./AgentRoster/AgentRoster";
import { RecentreIcon } from "./HudIcon";
import { MeadowClock } from "./MeadowClock/MeadowClock";
import { type HudMode, ModeSwitch } from "./ModeSwitch/ModeSwitch";
import { OptionsDialog } from "./OptionsDialog/OptionsDialog";
import { sampleAgents } from "./sampleAgents";

import "./lifeHud.css";

/** What the camera is doing, as the HUD reports it to the visitor. */
export type PanStatus = "idle" | "panning" | "centred";

const panMessages: Record<PanStatus, string> = {
  idle: "Move to an edge or press WASD to pan",
  panning: "Camera panning",
  centred: "Camera centred",
};

/** Build and Shop say plainly that they are not ready, rather than doing nothing. */
const modeNotes: Record<HudMode, string | null> = {
  live: null,
  build: "Build tools aren't ready yet",
  shop: "The shop hasn't opened yet",
};

type LifeHudProps = {
  panStatus: PanStatus;
  onRecentre: () => void;
};

/**
 * The single floating tray over the full-screen meadow. It gathers everything a
 * life-sim keeps at hand, so the scene itself never needs other chrome.
 */
export function LifeHud({ panStatus, onRecentre }: LifeHudProps) {
  const [mode, setMode] = useState<HudMode>("live");
  const modeNote = modeNotes[mode];
  const statusMessage =
    panStatus === "idle" && modeNote !== null ? modeNote : panMessages[panStatus];

  return (
    <TooltipProvider delay={250}>
      <section aria-label="Meadow controls" className="life-hud">
        <span className="life-hud__sample">POC · sample data</span>

        <AgentRoster agents={sampleAgents} />

        <div className="life-hud__place">
          <h1 className="life-hud__title">Mossbell Meadow</h1>
          <MeadowClock />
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
            <OptionsDialog />
          </div>
          <ModeSwitch mode={mode} onModeChange={setMode} />
        </div>
      </section>
    </TooltipProvider>
  );
}
