import type { ReactNode } from "react";

import { Button } from "@cribbit/core/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";

import { type BuildTool, buildToolOrder, buildTools } from "../../building/mode/buildTools";
import { DoorIcon, RedoIcon, RemoveIcon, UndoIcon, WallIcon, WindowIcon } from "../HudIcon";

import "./buildPalette.css";

const toolIcons: Readonly<Record<BuildTool, ReactNode>> = {
  wall: <WallIcon />,
  door: <DoorIcon />,
  window: <WindowIcon />,
  remove: <RemoveIcon />,
};

type BuildPaletteProps = {
  tool: BuildTool;
  onToolChange: (tool: BuildTool) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
};

/**
 * The build tools, raised out of the tray only while Build is the mode, so the
 * tray keeps one shape and the tools sit right above the switch that opened them.
 * Undo and redo sit at the end, for taking back the player's own building.
 */
export const BuildPalette = ({
  tool,
  onToolChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: BuildPaletteProps) => {
  const handleValueChange = (value: string[]) => {
    const nextTool = buildToolOrder.find((option) => option === value[0]);

    // Pressing the active tool again would leave build mode with no tool at all.
    if (nextTool) {
      onToolChange(nextTool);
    }
  };

  return (
    <div className="build-palette">
      <ToggleGroup
        aria-label="Build tools"
        className="build-palette__tools"
        onValueChange={handleValueChange}
        value={[tool]}
      >
        {buildToolOrder.map((option) => (
          <ToggleGroupItem className="build-palette__item" key={option} value={option}>
            {toolIcons[option]}
            <span>{buildTools[option].label}</span>
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <span aria-hidden="true" className="build-palette__divider" />
      <Button
        aria-keyshortcuts="Control+Z Meta+Z"
        className="build-palette__item"
        disabled={!canUndo}
        onClick={onUndo}
        variant="ghost"
      >
        <UndoIcon />
        <span>Undo</span>
      </Button>
      <Button
        aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
        className="build-palette__item"
        disabled={!canRedo}
        onClick={onRedo}
        variant="ghost"
      >
        <RedoIcon />
        <span>Redo</span>
      </Button>
    </div>
  );
};
