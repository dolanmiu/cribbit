import type { ReactNode } from "react";

import { ToggleGroup, ToggleGroupItem } from "@cribbit/core/ui/components/toggle-group";

import { BuildIcon, LiveIcon, ShopIcon } from "../HudIcon";

/**
 * The life-sim modes the HUD offers. Only Live is real today; Build and Shop
 * exist so the tray shows where decorating and furniture will live.
 */
export type HudMode = "live" | "build" | "shop";

const modeOptions: readonly { value: HudMode; label: string; icon: ReactNode }[] = [
  { value: "live", label: "Live", icon: <LiveIcon /> },
  { value: "build", label: "Build", icon: <BuildIcon /> },
  { value: "shop", label: "Shop", icon: <ShopIcon /> },
];

type ModeSwitchProps = {
  mode: HudMode;
  onModeChange: (mode: HudMode) => void;
};

/** Big, labelled mode buttons, so the switch reads at a glance. */
export function ModeSwitch({ mode, onModeChange }: ModeSwitchProps) {
  function handleValueChange(value: string[]) {
    const nextMode = modeOptions.find((option) => option.value === value[0]);

    // Pressing the active mode again would leave the HUD in no mode at all.
    if (nextMode) {
      onModeChange(nextMode.value);
    }
  }

  return (
    <ToggleGroup
      aria-label="Mode"
      className="mode-switch"
      onValueChange={handleValueChange}
      value={[mode]}
    >
      {modeOptions.map((option) => (
        <ToggleGroupItem className="mode-switch__item" key={option.value} value={option.value}>
          {option.icon}
          <span>{option.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
