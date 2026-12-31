import { householdScale, type StationKind, type Yard } from "@punktown/crib/ground";

import { FurnitureModel } from "../../FurnitureModel/FurnitureModel";

type StationsProps = {
  readonly stations: Yard["stations"];
  readonly busy: ReadonlySet<StationKind>;
};

/**
 * Where critters go to use their agents' tools when the household has built
 * nowhere of its own for them: the bookshelf, the filing cabinet, the
 * workbench and the letterbox, wherever there's land for each. Each shows
 * when someone is using it, so the yard reads at a glance even where critters
 * stand in each other's way.
 */
export const Stations = ({ stations, busy }: StationsProps) => {
  return (
    <group name="stations">
      {Object.values(stations).map(({ at, facing, kind }) => (
        <group key={kind} position={[at.x, -0.03, at.z]} rotation-y={facing} scale={householdScale}>
          <FurnitureModel busy={(busy as ReadonlySet<string>).has(kind)} kind={kind} />
        </group>
      ))}
    </group>
  );
};
