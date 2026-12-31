import { Button } from "@punktown/core/ui/components/button";
import { limits } from "@punktown/models";

import { DownIcon, UpIcon } from "./FloorIcons";

import "./floorPicker.css";

/** What each storey is called, from the ground up. */
const floorNames = [
  "Ground floor",
  "First floor",
  "Second floor",
  "Third floor",
  "Fourth floor",
  "Fifth floor",
].slice(0, limits.storey + 1);

type FloorPickerProps = {
  /** The storey being furnished, and the highest there is. */
  readonly floor: number;
  readonly topFloor: number;
  readonly onGoTo: (floor: number) => void;
};

/**
 * Which floor of the houses is being furnished, and the way up and down. It's
 * only there once something has an upstairs, since until then there's nowhere
 * else to go.
 */
export const FloorPicker = ({ floor, topFloor, onGoTo }: FloorPickerProps) => {
  if (topFloor === 0) {
    return null;
  }

  return (
    <div aria-label="Floor to furnish" className="floor-picker" role="group">
      <Button
        aria-keyshortcuts="PageDown"
        aria-label="Down a floor"
        disabled={floor === 0}
        onClick={() => onGoTo(floor - 1)}
        size="icon-sm"
        variant="ghost"
      >
        <DownIcon />
      </Button>
      <span aria-live="polite" className="floor-picker__name">
        {floorNames[floor]}
      </span>
      <Button
        aria-keyshortcuts="PageUp"
        aria-label="Up a floor"
        disabled={floor === topFloor}
        onClick={() => onGoTo(floor + 1)}
        size="icon-sm"
        variant="ghost"
      >
        <UpIcon />
      </Button>
    </div>
  );
};
