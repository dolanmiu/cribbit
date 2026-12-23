import { gardenBed } from "@cribbit/crib/ground";

import { furnitureColours } from "../../FurnitureModel/palette";

/** How far the bed's wooden edge stands round the patches. */
const rim = 0.12;
const boardHeight = 0.16;
const boardThickness = 0.07;

/**
 * The raised bed finished work blooms in: dark soil boxed in by four wooden
 * boards, the furniture's wood, so it reads as made by the household.
 */
export const GardenBed = () => {
  const width = gardenBed.maxX - gardenBed.minX + 2 * rim;
  const depth = gardenBed.maxZ - gardenBed.minZ + 2 * rim;
  const boards: readonly { at: [number, number]; size: [number, number] }[] = [
    { at: [0, -depth / 2], size: [width, boardThickness] },
    { at: [0, depth / 2], size: [width, boardThickness] },
    { at: [-width / 2, 0], size: [boardThickness, depth] },
    { at: [width / 2, 0], size: [boardThickness, depth] },
  ];

  return (
    <group
      name="garden bed"
      position={[(gardenBed.minX + gardenBed.maxX) / 2, 0, (gardenBed.minZ + gardenBed.maxZ) / 2]}
    >
      <mesh position-y={0.05} receiveShadow>
        <boxGeometry args={[width, 0.1, depth]} />
        <meshToonMaterial color="#a8835f" />
      </mesh>
      {boards.map(({ at: [x, z], size: [across, deep] }) => (
        <mesh castShadow key={`${x} ${z}`} position={[x, boardHeight / 2, z]}>
          <boxGeometry args={[across, boardHeight, deep]} />
          <meshToonMaterial color={furnitureColours.wood} />
        </mesh>
      ))}
    </group>
  );
};
