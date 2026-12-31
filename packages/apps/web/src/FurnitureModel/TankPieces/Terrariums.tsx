import type { ReactNode } from "react";

import { furnitureSpecs } from "@punktown/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";
import { Gecko, Ladybird, Snail } from "./Crawlers";
import { type CaseSize, Droplets, Floor, GlassCase, Hood, Smudges, TankStand } from "./Glass";
import { freshLook, leafLooks, type TankLook, type TankProps } from "./tankLook";

/** A fern of a few fronds fanning out from one root, `tall`, green or drying out as `look` says. */
const Fern = ({
  x,
  z,
  tall,
  look,
}: {
  readonly x: number;
  readonly z: number;
  readonly tall: number;
  readonly look: TankLook;
}) => {
  const leaf = leafLooks[look.tend];

  return (
    <group name="fern" position={[x, 0.04, z]} scale={[1, leaf.droop, 1]}>
      {[0, 1, 2, 3, 4].map((frond) => (
        <group key={frond} rotation={[0, (frond / 5) * Math.PI * 2, 0.45 + (frond % 2) * 0.15]}>
          <mesh position={[0, tall / 2, 0]} scale={[1, 1, 0.35]}>
            <coneGeometry args={[0.028, tall, 6]} />
            <Paint color={frond % 2 === 0 ? leaf.colour : colours.sage} />
          </mesh>
        </group>
      ))}
    </group>
  );
};

/** A soft dome of moss `across` wide. */
const Moss = ({
  x,
  z,
  across,
  look,
}: {
  readonly x: number;
  readonly z: number;
  readonly across: number;
  readonly look: TankLook;
}) => {
  return (
    <mesh position={[x, 0.04, z]} scale={[1, 0.55, 0.8]}>
      <sphereGeometry args={[across / 2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <Paint color={leafLooks[look.tend].colour} />
    </mesh>
  );
};

/** A spotted toadstool. */
const Toadstool = ({ x, z }: { readonly x: number; readonly z: number }) => {
  return (
    <group name="toadstool" position={[x, 0.04, z]}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.01, 0.013, 0.06, 8]} />
        <Paint color={colours.paper} />
      </mesh>
      <mesh position={[0, 0.058, 0]} scale={[1, 0.7, 1]}>
        <sphereGeometry args={[0.03, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Paint color={colours.coral} />
      </mesh>
      {[0, 2.1, 4.2].map((angle) => (
        <mesh key={angle} position={[Math.cos(angle) * 0.016, 0.075, Math.sin(angle) * 0.016]}>
          <sphereGeometry args={[0.005, 5, 4]} />
          <Paint color={colours.paper} />
        </mesh>
      ))}
    </group>
  );
};

const jar = { lift: 0.45, radius: 0.2, height: 0.36 } as const;

/** A glass jar of moss and a toadstool on a little table, with a cork in it and a ladybird about. */
export const MossJar = ({ tank }: TankProps) => {
  const look = tank ?? freshLook;
  const { width, depth } = furnitureSpecs["moss-jar"];
  const { lift, radius, height } = jar;
  const room = { width: radius * 1.6, height, depth: radius * 2 };

  return (
    <group name="moss jar">
      <TankStand depth={depth} height={lift} look="table" width={width} />
      <group position={[0, lift, 0]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[radius - 0.01, radius - 0.01, 0.04, 20]} />
          <Paint color={colours.soil} />
        </mesh>
        <Moss across={radius * 1.6} look={look} x={0} z={0} />
        <Toadstool x={0.05} z={0.06} />
        <Ladybird across={radius * 1.6} high={0.04 + radius * 0.8 * 0.55} />
        {look.tended && <Droplets size={room} />}
        <mesh position={[0, height / 2, 0]}>
          <cylinderGeometry args={[radius, radius, height, 24, 1, true]} />
          <Paint color={colours.glass} see={0.12} />
        </mesh>
        <Smudges clean={look.clean} size={room} />
        <mesh castShadow position={[0, height + 0.02, 0]}>
          <cylinderGeometry args={[radius * 0.7, radius * 0.62, 0.05, 16]} />
          <Paint color={colours.cork} />
        </mesh>
      </group>
    </group>
  );
};

/** A glass case of plants on a stand, `room` inside, under a glass roof or open below a lamp hood. */
const Case = ({
  lift,
  room,
  stand,
  look,
  roof,
  children,
}: {
  readonly lift: number;
  readonly room: CaseSize;
  readonly stand: CaseSize;
  readonly look: TankLook;
  readonly roof: "gable" | "hood";
  readonly children: ReactNode;
}) => {
  return (
    <>
      <TankStand {...stand} height={lift} look="cabinet" />
      <group position={[0, lift, 0]}>
        <Floor colour={colours.soil} room={room} />
        {children}
        {look.tended && <Droplets size={room} />}
        <GlassCase clean={look.clean} size={room} />
        {roof === "hood" ? <Hood room={room} /> : <Gable room={room} />}
      </group>
    </>
  );
};

/** A glasshouse's peaked roof, two panes meeting at a brass ridge. */
const Gable = ({ room }: { readonly room: CaseSize }) => {
  const rise = 0.16;
  const slope = Math.atan2(rise, room.depth / 2);
  const pane = Math.hypot(rise, room.depth / 2);

  return (
    <group name="roof" position={[0, room.height, 0]}>
      {[1, -1].map((side) => (
        <mesh
          key={side}
          position={[0, rise / 2, (side * room.depth) / 4]}
          rotation-x={side * slope - Math.PI / 2}
        >
          <planeGeometry args={[room.width + 0.02, pane]} />
          <Paint color={colours.glass} see={0.22} />
        </mesh>
      ))}
      {[-1, 1].flatMap((end) =>
        [1, -1].map((side) => (
          <mesh
            castShadow
            key={`rafter ${end} ${side}`}
            position={[(end * (room.width + 0.02)) / 2, rise / 2, (side * room.depth) / 4]}
            rotation-x={side * slope}
          >
            <boxGeometry args={[0.025, 0.025, pane]} />
            <Paint color={colours.darkSteel} />
          </mesh>
        )),
      )}
      <mesh castShadow position={[0, rise, 0]} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.012, 0.012, room.width + 0.06, 8]} />
        <Paint color={colours.brass} />
      </mesh>
    </group>
  );
};

/** A glasshouse of ferns and moss on a cabinet, with a snail on its rounds. */
export const Terrarium = ({ busy, tank }: TankProps) => {
  const look = tank ?? freshLook;
  const { width, depth } = furnitureSpecs.terrarium;
  const room = { width: width - 0.1, height: 0.36, depth: depth - 0.1 };

  return (
    <group name="terrarium">
      <Case lift={0.4} look={look} roof="gable" room={room} stand={{ width, depth, height: 0.4 }}>
        <Fern look={look} tall={0.22} x={-0.28} z={-0.08} />
        <Fern look={look} tall={0.17} x={0.3} z={-0.1} />
        <Fern look={look} tall={0.12} x={0.05} z={-0.14} />
        <Moss across={0.16} look={look} x={-0.12} z={0.08} />
        <Moss across={0.12} look={look} x={0.22} z={0.1} />
        <Toadstool x={-0.3} z={0.12} />
        {[-0.02, 0.06, 0.13].map((x) => (
          <mesh key={x} position={[x, 0.045, 0.02 + x * 0.3]} scale={[1.3, 0.6, 1]}>
            <sphereGeometry args={[0.018, 8, 5]} />
            <Paint color={colours.stone} />
          </mesh>
        ))}
        <Snail busy={busy} look={look} room={room} />
      </Case>
    </group>
  );
};

/** Where the vivarium's branch rests on the floor and where it reaches up to, across and up. */
const branch = [
  [-0.55, 0.05],
  [0.15, 0.4],
] as const;

/** A big glass case with a branch, a pool and a gecko to watch, under a warm lamp at the back. */
export const Vivarium = ({ busy, tank }: TankProps) => {
  const look = tank ?? freshLook;
  const { width, depth } = furnitureSpecs.vivarium;
  const room = { width: width - 0.1, height: 0.55, depth: depth - 0.1 };
  const [[footX, footY], [topX, topY]] = branch;

  return (
    <group name="vivarium">
      <Case lift={0.38} look={look} roof="hood" room={room} stand={{ width, depth, height: 0.38 }}>
        <mesh position={[0, 0.045, 0]}>
          <boxGeometry args={[room.width * 0.55, 0.012, room.depth * 0.7]} />
          <Paint color={colours.gravel} />
        </mesh>
        <mesh
          castShadow
          position={[(footX + topX) / 2, (footY + topY) / 2, -0.04]}
          rotation-z={Math.atan2(topY - footY, topX - footX) - Math.PI / 2}
        >
          <cylinderGeometry
            args={[0.025, 0.035, Math.hypot(topX - footX, topY - footY) + 0.08, 8]}
          />
          <Paint color={colours.darkWood} />
        </mesh>
        <mesh position={[0.45, 0.048, 0.1]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.11, 20]} />
          <Paint color={colours.water} />
        </mesh>
        <mesh position={[0.5, 0.07, -0.12]} scale={[1.4, 0.8, 1]}>
          <sphereGeometry args={[0.07, 10, 6]} />
          <Paint color={colours.darkStone} />
        </mesh>
        <Fern look={look} tall={0.3} x={-0.6} z={-0.15} />
        <Fern look={look} tall={0.22} x={0.65} z={-0.16} />
        <Moss across={0.2} look={look} x={-0.2} z={0.12} />
        <Gecko branch={branch} busy={busy} look={look} room={room} />
      </Case>
    </group>
  );
};
