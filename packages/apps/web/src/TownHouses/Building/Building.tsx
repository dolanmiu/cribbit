import { useFrame } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";

import { blockId, type Town } from "@cribbit/crib/ground";

import type { Building as BuildingPlan } from "../../town/raiseTown";
import { type FinishedSheets, type SheetArrays, type Stuff, stuffs } from "../../town/sheet/sheet";
import { footOf, townSize } from "../../town/size";
import { usePrefersReducedMotion } from "../../usePrefersReducedMotion";
import type { Landings } from "../landings";
import { createBuildingMaterials, type TownDials } from "../townMaterials";

/** What casts a building's shadow; its woodwork is too fine to change the shape of it. */
const casting: ReadonlySet<Stuff> = new Set(["brick", "stone", "plaster", "tiles"]);

/** How high an opened building is drawn: up to the ground floor's ceiling. */
const openedTo = footOf(1) - townSize.sliver / 2;

const geometryOf = (arrays: SheetArrays): BufferGeometry => {
  const geometry = new BufferGeometry();

  geometry.setAttribute("position", new BufferAttribute(arrays.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(arrays.normals, 3));
  geometry.setAttribute("uv", new BufferAttribute(arrays.uvs, 2));
  geometry.setAttribute("color", new BufferAttribute(arrays.colours, 3));
  geometry.setAttribute("spring", new BufferAttribute(arrays.springs, 3));
  geometry.setAttribute(
    "landed",
    new BufferAttribute(new Float32Array(arrays.blocks.length * 3), 3),
  );
  geometry.setIndex(arrays.indices);
  geometry.computeBoundingSphere();

  return geometry;
};

/** Writes when each corner's block landed, for the shader to spring it up from. */
const markLandings = (
  geometry: BufferGeometry,
  arrays: SheetArrays,
  { built }: FinishedSheets,
  landings: Landings,
): void => {
  const landed = geometry.getAttribute("landed");
  const times = built.map(({ plot, storey }) => landings.of(blockId(plot, storey)));

  arrays.blocks.forEach((block, corner) => {
    landed.setXYZ(corner, times[block].at, times[block].squash, arrays.lids[corner]);
  });
  landed.needsUpdate = true;
};

type BuildingProps = {
  readonly building: BuildingPlan;
  readonly town: Town;
  readonly landings: Landings;
  readonly dials: TownDials;
  /** Whether it should be opened up to look in, asked every frame. */
  readonly isOpen: (id: string) => boolean;
};

/**
 * One building, drawn in a handful of goes however many blocks it's made of. It's
 * raised again only when something it depends on changes, and slides open from
 * the roof down to show its ground floor.
 */
export const Building = memo(
  ({ building, town, landings, dials, isOpen }: BuildingProps) => {
    const still = usePrefersReducedMotion();
    const sheets = useMemo(() => building.raise(), [building]);
    const geometries = useMemo(
      () =>
        stuffs
          .filter((stuff) => sheets.arrays[stuff].indices.length > 0)
          .map((stuff) => ({ stuff, geometry: geometryOf(sheets.arrays[stuff]) })),
      [sheets],
    );
    const materials = useMemo(() => createBuildingMaterials(dials), [dials]);
    const tallest = useMemo(
      () =>
        footOf(Math.max(0, ...sheets.built.map(({ storey }) => storey)) + 1) +
        townSize.roof.spire +
        1,
      [sheets],
    );

    // Before it's first drawn, or a new block would show at full height for a frame.
    useLayoutEffect(() => {
      if (!still) {
        landings.follow(town, dials.now.value);
      }

      for (const { stuff, geometry } of geometries) {
        markLandings(geometry, sheets.arrays[stuff], sheets, landings);
      }
    }, [geometries, landings, dials, sheets, still, town]);

    useEffect(() => () => geometries.forEach(({ geometry }) => geometry.dispose()), [geometries]);
    useEffect(() => () => materials.dispose(), [materials]);

    useFrame((_, delta) => {
      const { cut } = materials;
      const goal = building.opensWith.some(isOpen) ? openedTo : tallest;

      cut.value = still
        ? goal
        : Math.min(tallest, cut.value) +
          (goal - Math.min(tallest, cut.value)) * (1 - Math.exp(-9 * Math.min(delta, 0.1)));
    });

    return (
      <group name={building.id}>
        {geometries.map(({ stuff, geometry }) => (
          <mesh
            castShadow={casting.has(stuff)}
            customDepthMaterial={casting.has(stuff) ? materials.shadow : undefined}
            geometry={geometry}
            key={stuff}
            material={materials.drawn[stuff]}
            name={stuff}
            receiveShadow={stuff !== "glass"}
          />
        ))}
      </group>
    );
  },
  (before, after) =>
    before.building.id === after.building.id &&
    before.building.key === after.building.key &&
    before.isOpen === after.isOpen,
);
