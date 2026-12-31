import { type ComponentProps, useState } from "react";
import { vi } from "vitest";

import type { StoredHire, Tallies } from "@punktown/crib";
import type { HomePlan, PlacedFurniture } from "@punktown/crib/ground";

import { AccountProvider } from "../account/AccountContext";
import { pip } from "../account/fakeAccounts.test-utils";
import type { BuildTool } from "../building/tools/buildTools";
import { useSampleCrib } from "../crib/sampleCrib.test-utils";
import type { HeldPiece } from "../furniture/buyMode";
import { LifeHud } from "./LifeHud";
import type { HudMode } from "./ModeSwitch/ModeSwitch";

type LifeHudHarnessProps = Pick<ComponentProps<typeof LifeHud>, "panStatus"> & {
  onRecentre?: () => void;
  buildNote?: string;
  /** A piece clicked in the meadow before the tray is looked at. */
  piece?: PlacedFurniture;
  /** A finished task whose flower was clicked before the tray is looked at. */
  flowerTask?: string;
  /** A critter clicked in the meadow before the tray is looked at. */
  critterId?: string;
  /** A pet clicked in the meadow before the tray is looked at. */
  petId?: string;
  /** What the household has called its crib, if not the name it was founded with. */
  cribName?: string;
  /** What the crib holds, if not its starting acorns. */
  acorns?: number;
  /** What the household has built, if not the sample crib's own. */
  home?: HomePlan;
  /** What the crib has counted towards its treasures, if not nothing. */
  tallies?: Tallies;
  /** Who works for whom, if anyone does. */
  hires?: readonly StoredHire[];
};

/** The tray over the sample crib. It owns the mode and tool the way the stage does, so switching behaves as in the app. */
export const LifeHudHarness = ({
  panStatus,
  onRecentre = vi.fn(),
  buildNote,
  piece,
  flowerTask,
  critterId,
  petId,
  cribName,
  acorns,
  home,
  tallies,
  hires,
}: LifeHudHarnessProps) => {
  const [chosen, setChosen] = useState<PlacedFurniture | null>(piece ?? null);
  const [flower, setFlower] = useState<string | null>(flowerTask ?? null);
  const [critter, setCritter] = useState<string | null>(critterId ?? null);
  const [mode, setMode] = useState<HudMode>("live");
  const [tool, setTool] = useState<BuildTool>("build");
  const [held, setHeld] = useState<HeldPiece | null>(null);
  const sample = useSampleCrib();
  const meadow = {
    ...sample,
    crib: {
      ...sample.crib,
      name: cribName ?? sample.crib.name,
      home: home ?? sample.crib.home,
      purse: acorns === undefined ? sample.crib.purse : { acorns, stored: true },
      tallies: tallies ?? sample.crib.tallies,
      hires: hires ?? sample.crib.hires,
    },
  };

  return (
    <AccountProvider value={{ account: pip, signOut: vi.fn(), mayHost: async () => false }}>
      <LifeHud
        meadow={meadow}
        build={{
          tool,
          note: buildNote ?? `Using the ${tool} tool`,
          shape: "house",
          paint: "cream",
          chooseTool: setTool,
          chooseShape: vi.fn(),
          choosePaint: vi.fn(),
          canUndo: false,
          canRedo: false,
          undo: vi.fn(),
          redo: vi.fn(),
          sound: { on: true, toggle: vi.fn() },
        }}
        buy={{
          held,
          note: held === null ? "Pick something" : `Holding the ${held.kind}`,
          choose: (kind) => setHeld({ kind, rotation: 0, id: null }),
          turn: vi.fn(),
          putAway: () => setHeld(null),
          floor: 0,
          topFloor: 0,
          goToFloor: vi.fn(),
        }}
        mode={mode}
        onModeChange={setMode}
        onRecentre={onRecentre}
        panStatus={panStatus}
        chosen={{
          piece: chosen,
          using: [],
          flower,
          pet: petId ?? null,
          critter,
          chooseCritter: (critterId) => {
            setChosen(null);
            setFlower(null);
            setCritter(critterId);
          },
          close: () => {
            setChosen(null);
            setFlower(null);
          },
        }}
      />
    </AccountProvider>
  );
};
