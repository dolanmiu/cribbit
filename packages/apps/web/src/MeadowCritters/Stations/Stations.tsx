import { type StationKind, stationKinds, stations } from "@cribbit/crib/ground";

import { FurnitureModel } from "../../FurnitureModel/FurnitureModel";

/**
 * Where critters go to use their agents' tools when the household has built
 * nowhere of its own for them: the bookshelf, the filing cabinet and the
 * workbench along the far side of the work yard, and the letterbox behind the
 * task board. Each shows when someone is using it,
 * so the yard reads at a glance even where critters stand in each other's way.
 */
export const Stations = ({ busy }: { readonly busy: ReadonlySet<StationKind> }) => {
  return (
    <group name="stations">
      {stationKinds.map((kind) => {
        const { at, facing } = stations[kind];

        return (
          <group key={kind} position={[at.x, -0.03, at.z]} rotation-y={facing}>
            <FurnitureModel busy={busy.has(kind)} kind={stations[kind].kind} />
          </group>
        );
      })}
    </group>
  );
};
