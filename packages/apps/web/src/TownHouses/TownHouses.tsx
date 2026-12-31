import { useFrame } from "@react-three/fiber";
import { memo, useMemo, useState } from "react";

import { type Flight, meadowGrid, type Town } from "@punktown/crib/ground";

import { darknessOf } from "../MeadowScenery/Daylight/lightOfDay";
import { useDaylight } from "../MeadowScenery/Daylight/useDaylight";
import { planTown } from "../town/raiseTown";
import { Building } from "./Building/Building";
import { ChimneySmoke } from "./ChimneySmoke/ChimneySmoke";
import { createLandings } from "./landings";
import type { OpenHouses } from "./openHouses";
import { TownGround } from "./TownGround/TownGround";
import type { TownDials } from "./townMaterials";
import { WindWheels } from "./WindWheels/WindWheels";

type TownHousesProps = {
  readonly town: Town;
  /** The crib owner's time zone, whose evenings light the windows; `null` for this computer's own. */
  readonly timeZone: string | null;
  /** The stairs critters use in it. */
  readonly flights: readonly Flight[];
  /** What's being looked at in a house, asked every frame. */
  readonly openingOf: OpenHouses["openingOf"];
  /** Told how far each house has got as it opens, for whatever stands in it to wait for. */
  readonly onLevel?: OpenHouses["reached"];
};

/**
 * The town the household has built: every house, arch and path worked out from
 * the blocks and paths people asked for. New blocks spring up as they land,
 * whoever laid them.
 */
export const TownHouses = memo(
  ({ town, timeZone, flights, openingOf, onLevel }: TownHousesProps) => {
    const buildings = useMemo(() => planTown(meadowGrid, town, flights), [town, flights]);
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
            openingOf={openingOf}
            onLevel={onLevel}
            key={building.id}
            landings={landings}
            dials={dials}
            town={town}
          />
        ))}
        <ChimneySmoke buildings={buildings} darkness={darkness} openingOf={openingOf} />
        <WindWheels buildings={buildings} openingOf={openingOf} />
      </group>
    );
  },
);
