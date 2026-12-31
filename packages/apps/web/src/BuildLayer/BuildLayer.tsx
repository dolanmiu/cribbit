import type { Town } from "@punktown/crib/ground";
import type { Paint } from "@punktown/models";

import type { BuildPointerEvent } from "../building/tools/buildState";
import type { Ghost } from "../building/tools/buildView";
import { GroundPicker } from "../GroundPicker/GroundPicker";
import { GhostBlock } from "./GhostBlock/GhostBlock";
import { PlotLines } from "./PlotLines/PlotLines";

type BuildLayerProps = {
  readonly town: Town;
  readonly ghost: Ghost | null;
  /** The paint in hand, which what's about to be built or painted glows with. */
  readonly paint: Paint;
  readonly onPointer: (event: BuildPointerEvent) => void;
};

/**
 * The scene overlays that exist only in build mode: the lie of the plots, the
 * outline of what a click would do, and what hears the pointer.
 */
export const BuildLayer = ({ town, ghost, paint, onPointer }: BuildLayerProps) => {
  return (
    <group name="build layer">
      <PlotLines town={town} />
      <GroundPicker onPointer={onPointer} />
      {ghost !== null && <GhostBlock ghost={ghost} paint={paint} />}
    </group>
  );
};
