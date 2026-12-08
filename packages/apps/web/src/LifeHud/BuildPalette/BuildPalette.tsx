import type { ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";

import { type BuildTool, buildToolOrder, buildTools } from "../../building/mode/buildTools";
import { DoorIcon, RemoveIcon, WallIcon, WindowIcon } from "../HudIcon";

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
};

/**
 * The build tools, raised out of the tray only while Build is the mode, so the
 * tray keeps one shape and the tools sit right above the switch that opened them.
 */
export const BuildPalette = ({ tool, onToolChange }: BuildPaletteProps) => {
  const handleValueChange = (value: string[]) => {
    const nextTool = buildToolOrder.find((option) => option === value[0]);

    // Pressing the active tool again would leave build mode with no tool at all.
    if (nextTool) {
      onToolChange(nextTool);
    }
  };

  return (
    <ToggleGroup
      aria-label="Build tools"
      className="build-palette"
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
  );
};
