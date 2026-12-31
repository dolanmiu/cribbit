import type { ReactNode } from "react";

import { Button } from "@punktown/core/ui/components/button";
import { ToggleGroup, ToggleGroupItem } from "@punktown/core/ui/components/toggle-group";
import { type Paint, paints, type Shape, shapes } from "@punktown/models";

import type { SoundSwitch } from "../../building/sounds/useBuildSounds";
import {
  type BuildTool,
  buildToolOrder,
  buildTools,
  shapeNames,
} from "../../building/tools/buildTools";
import type { BuildMode } from "../../building/useBuildMode";
import {
  BlockIcon,
  CastleIcon,
  HouseIcon,
  KeepIcon,
  MutedIcon,
  PaintIcon,
  PathIcon,
  RedoIcon,
  RemoveIcon,
  SoundIcon,
  TowerIcon,
  UndoIcon,
} from "../HudIcon";
import { PaintSwatch } from "./PaintSwatch/PaintSwatch";

import "./buildPalette.css";

const toolIcons: Readonly<Record<BuildTool, ReactNode>> = {
  build: <BlockIcon />,
  path: <PathIcon />,
  paint: <PaintIcon />,
  remove: <RemoveIcon />,
};

const shapeIcons: Readonly<Record<Shape, ReactNode>> = {
  house: <HouseIcon />,
  tower: <TowerIcon />,
  castle: <CastleIcon />,
  keep: <KeepIcon />,
};

/** What the palette shows of build mode, and the choices it makes in it. */
export type BuildControls = Pick<
  BuildMode,
  | "tool"
  | "shape"
  | "paint"
  | "chooseTool"
  | "chooseShape"
  | "choosePaint"
  | "canUndo"
  | "canRedo"
  | "undo"
  | "redo"
> & { readonly sound: SoundSwitch };

type ChoiceProps<Option extends string> = {
  readonly label: string;
  readonly className: string;
  readonly options: readonly Option[];
  /** What's chosen, or `null` while the tool in hand has no use for it. */
  readonly chosen: Option | null;
  readonly onChoose: (option: Option) => void;
  readonly children: (option: Option) => ReactNode;
};

/** One of a few, where pressing the one that's chosen leaves it chosen. */
const Choice = <Option extends string>({
  label,
  className,
  options,
  chosen,
  onChoose,
  children,
}: ChoiceProps<Option>) => {
  return (
    <ToggleGroup
      aria-label={label}
      className={className}
      onValueChange={(value: string[]) => {
        const next = options.find((option) => option === value[0]);

        // Pressing it again has it let go of, which with a tool would leave none in hand.
        if (next !== undefined || chosen !== null) {
          onChoose(next ?? (chosen as Option));
        }
      }}
      value={chosen === null ? [] : [chosen]}
    >
      {options.map(children)}
    </ToggleGroup>
  );
};

/**
 * What there is to build with, raised out of the tray only while Build is the
 * mode, so the tray keeps one shape and the tools sit right above the switch
 * that opened them. What to build, and in what colour, comes over the tools;
 * undo and redo sit at the end, for taking back the player's own building.
 */
export const BuildPalette = ({
  tool,
  shape,
  paint,
  chooseTool,
  chooseShape,
  choosePaint,
  canUndo,
  canRedo,
  undo,
  redo,
  sound,
}: BuildControls) => {
  return (
    <div className="build-palette">
      <div className="build-palette__row">
        <Choice
          chosen={tool === "build" ? shape : null}
          className="build-palette__tools"
          label="What to build"
          onChoose={chooseShape}
          options={shapes}
        >
          {(option) => (
            <ToggleGroupItem className="build-palette__item" key={option} value={option}>
              {shapeIcons[option]}
              <span>{shapeNames[option].label}</span>
            </ToggleGroupItem>
          )}
        </Choice>
        <span aria-hidden="true" className="build-palette__divider" />
        <Choice
          chosen={tool === "build" || tool === "paint" ? paint : null}
          className="build-palette__paints"
          label="Paint"
          onChoose={choosePaint}
          options={paints}
        >
          {(option: Paint) => <PaintSwatch key={option} paint={option} />}
        </Choice>
      </div>
      <div className="build-palette__row">
        <Choice
          chosen={tool}
          className="build-palette__tools"
          label="Build tools"
          onChoose={chooseTool}
          options={buildToolOrder}
        >
          {(option) => (
            <ToggleGroupItem className="build-palette__item" key={option} value={option}>
              {toolIcons[option]}
              <span>{buildTools[option].label}</span>
            </ToggleGroupItem>
          )}
        </Choice>
        <span aria-hidden="true" className="build-palette__divider" />
        <Button
          aria-keyshortcuts="Control+Z Meta+Z"
          className="build-palette__item"
          disabled={!canUndo}
          onClick={undo}
          variant="ghost"
        >
          <UndoIcon />
          <span>Undo</span>
        </Button>
        <Button
          aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
          className="build-palette__item"
          disabled={!canRedo}
          onClick={redo}
          variant="ghost"
        >
          <RedoIcon />
          <span>Redo</span>
        </Button>
        <Button
          aria-pressed={sound.on}
          className="build-palette__item build-palette__sound"
          onClick={sound.toggle}
          variant="ghost"
        >
          {sound.on ? <SoundIcon /> : <MutedIcon />}
          <span>Sound</span>
        </Button>
      </div>
    </div>
  );
};
