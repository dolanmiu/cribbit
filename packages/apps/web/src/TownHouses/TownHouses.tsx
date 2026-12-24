import { useFrame } from "@react-three/fiber";
import { memo, useMemo, useState } from "react";

import { meadowGrid, type Town } from "@cribbit/crib/ground";

import { darknessOf } from "../MeadowScenery/Daylight/lightOfDay";
import { useDaylight } from "../MeadowScenery/Daylight/useDaylight";
import { planTown } from "../town/raiseTown";
import { Building } from "./Building/Building";
import { ChimneySmoke } from "./ChimneySmoke/ChimneySmoke";
import { createLandings } from "./landings";
import { TownGround } from "./TownGround/TownGround";
import type { TownDials } from "./townMaterials";

type TownHousesProps = {
  readonly town: Town;
  /** The crib owner's time zone, whose evenings light the windows; `null` for this computer's own. */
  readonly timeZone: string | null;
  /** Whether a building should be opened up to look in, asked every frame. */
  readonly isOpen: (id: string) => boolean;
  /** Whether one that is shows what's upstairs too, asked every frame; it does unless told otherwise. */
  readonly isUpstairsShown?: () => boolean;
};

const always = () => true;

/**
 * The town the household has built: every house, arch and path worked out from
 * the blocks and paths people asked for. New blocks spring up as they land,
 * whoever laid them.
 */
export const TownHouses = memo(
  ({ town, timeZone, isOpen, isUpstairsShown = always }: TownHousesProps) => {
    const buildings = useMemo(() => planTown(meadowGrid, town), [town]);
    const [landings] = useState(createLandings);
    const [dials] = useState<TownDials>(() => ({ now: { value: 0 }, dark: { value: 0 } }));
    const darkness = darknessOf(useDaylight(timeZone));

    useFrame(({ clock }) => {
      dials.now.value = clock.elapsedTime;
      dials.dark.value = darkness;
    });

    return (
      <group name="town">
        <TownGround town={town} />
        {buildings.map((building) => (
          <Building
            building={building}
            isOpen={isOpen}
            isUpstairsShown={isUpstairsShown}
            key={building.id}
            landings={landings}
            dials={dials}
            town={town}
          />
        ))}
        <ChimneySmoke buildings={buildings} darkness={darkness} isOpen={isOpen} />
      </group>
    );
  },
);
