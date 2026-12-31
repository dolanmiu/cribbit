import { useFrame } from "@react-three/fiber";
import { memo, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { BufferAttribute, BufferGeometry, type Mesh, Vector2 } from "three";

import { blockId, meadowGrid, type Town } from "@punktown/crib/ground";

import type { Building as BuildingPlan } from "../../town/raiseTown";
import { type FinishedSheets, type SheetArrays, type Stuff, stuffs } from "../../town/sheet/sheet";
import { crownOf } from "../../town/size";
import { usePrefersReducedMotion } from "../../usePrefersReducedMotion";
import type { Landings } from "../landings";
import type { OpenHouses } from "../openHouses";
import { createBuildingMaterials, type TownDials } from "../townMaterials";
import { wallTable } from "../wallTable";

/** What casts a building's shadow; its woodwork is too fine to change the shape of it. */
const casting: ReadonlySet<Stuff> = new Set(["brick", "stone", "plaster", "tiles", "turf"]);

const scratch = new Vector2();

/** How quickly a house opens and shuts: most of the way in a third of a second. */
const openRate = 7;

/** This near to where something's going, it's there. */
const asGoodAs = 0.002;

/** Part of the way from one number to another, or all of it once there's next to none left. */
const eased = (from: number, to: number, share: number): number =>
  Math.abs(to - from) < asGoodAs ? to : from + (to - from) * share;

const geometryOf = (arrays: SheetArrays): BufferGeometry => {
  const geometry = new BufferGeometry();

  geometry.setAttribute("position", new BufferAttribute(arrays.positions, 3));
  geometry.setAttribute("normal", new BufferAttribute(arrays.normals, 3));
  geometry.setAttribute("uv", new BufferAttribute(arrays.uvs, 2));
  geometry.setAttribute("color", new BufferAttribute(arrays.colours, 3));
  geometry.setAttribute("spring", new BufferAttribute(arrays.springs, 3));
  geometry.setAttribute("outward", new BufferAttribute(arrays.outwards, 2));
  geometry.setAttribute("cuts", new BufferAttribute(arrays.cuts, 3));
  geometry.setAttribute("ends", new BufferAttribute(arrays.ends, 2));
  geometry.setAttribute(
    "landed",
    new BufferAttribute(new Float32Array(arrays.blocks.length * 3), 3),
  );
  geometry.setIndex(arrays.indices);
  geometry.computeBoundingSphere();

  return geometry;
};

/** How high a building goes, and how far out from its middle, with a little to spare. */
const sizeAbout = (middle: Vector2, { arrays }: FinishedSheets): Vector2 => {
  const size = new Vector2();

  for (const stuff of stuffs) {
    const { positions } = arrays[stuff];

    for (let at = 0; at < positions.length; at += 3) {
      size.x = Math.max(size.x, positions[at + 1]);
      size.y = Math.max(size.y, Math.hypot(positions[at] - middle.x, positions[at + 2] - middle.y));
    }
  }

  return size.addScalar(0.1);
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
  /** What's being looked at in a house, asked every frame. */
  readonly openingOf: OpenHouses["openingOf"];
  /** Told how far it has got as it opens. */
  readonly onLevel?: OpenHouses["reached"];
};

/**
 * One building, drawn in a handful of goes however many blocks it's made of. It's
 * raised again only when something it depends on changes, and opens as if cut
 * through from the front, with nothing between you and the rooms on the floor
 * you're looking at, and only the walls at the back left of what's over them.
 */
export const Building = memo(
  ({ building, town, landings, dials, openingOf, onLevel }: BuildingProps) => {
    const still = usePrefersReducedMotion();
    const tops = useRef<Mesh>(null);
    const sheets = useMemo(() => building.raise(), [building]);
    const geometries = useMemo(
      () =>
        stuffs
          .filter((stuff) => sheets.arrays[stuff].indices.length > 0)
          .map((stuff) => ({ stuff, geometry: geometryOf(sheets.arrays[stuff]) })),
      [sheets],
    );
    const materials = useMemo(() => createBuildingMaterials(dials), [dials]);
    // The middle of what it stands on, which is where its walls are in front of or behind, and how far it goes.
    useLayoutEffect(() => {
      const spots = sheets.built.map(({ plot }) => plot).filter((plot) => plot >= 0);

      for (const plot of spots) {
        const { x, z } = meadowGrid.plots[plot].middle;

        materials.cut.middle.value.add(scratch.set(x, z).divideScalar(spots.length));
      }

      materials.cut.size.value.copy(sizeAbout(materials.cut.middle.value, sheets));

      return () => void materials.cut.middle.value.set(0, 0);
    }, [materials, sheets]);
    useLayoutEffect(() => {
      const walls = wallTable(sheets.walls);

      materials.cut.walls.value = walls;

      return () => walls.dispose();
    }, [materials, sheets]);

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
      const opening = building.opensWith.map(openingOf).find((each) => each !== null);
      const share = still ? 1 : 1 - Math.exp(-openRate * Math.min(delta, 0.1));
      // Shut, there's nothing to see change.
      const change = cut.opened.value === 0 ? 1 : share;

      cut.opened.value = eased(cut.opened.value, opening === undefined ? 0 : 1, share);

      // One that's shutting does it as it stood open.
      if (opening !== undefined) {
        const crown = opening.capped ? crownOf(opening.floor + 1) : cut.size.value.x;

        cut.level.value = eased(cut.level.value, opening.floor, change);
        cut.crown.value = eased(cut.crown.value, crown, change);
        onLevel?.(building.id, cut.level.value);
      }

      if (tops.current !== null) {
        tops.current.visible = cut.opened.value > 0;
      }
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
            ref={stuff === "cut" ? tops : undefined}
            visible={stuff !== "cut"}
          />
        ))}
      </group>
    );
  },
  (before, after) =>
    before.building.id === after.building.id &&
    before.building.key === after.building.key &&
    before.openingOf === after.openingOf &&
    before.onLevel === after.onLevel,
);
