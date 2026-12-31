import { furnitureSpecs, hookNumber } from "@punktown/crib";

import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/** A piece someone can be using, which shows it while they are. */
type BusyProps = { readonly busy: boolean };

/** The books along each shelf, left to right: how wide and tall each is, and its cover. */
const shelves: readonly (readonly (readonly [number, number, string])[])[] = [
  [
    [0.08, 0.26, colours.terracotta],
    [0.06, 0.3, colours.sage],
    [0.09, 0.24, colours.lilac],
    [0.07, 0.28, colours.glass],
    [0.1, 0.22, colours.butter],
    [0.06, 0.3, colours.terracotta],
  ],
  [
    [0.07, 0.24, colours.glass],
    [0.09, 0.3, colours.butter],
    [0.06, 0.26, colours.sage],
    [0.08, 0.28, colours.lilac],
    [0.07, 0.25, colours.terracotta],
  ],
  [
    [0.1, 0.27, colours.sage],
    [0.06, 0.24, colours.lilac],
    [0.08, 0.3, colours.glass],
    [0.07, 0.26, colours.butter],
  ],
];

/** A tall bookshelf, its front facing +z. One book is out while someone reads. */
export const Bookshelf = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.bookshelf;

  return (
    <group name="bookshelf">
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[(side * (width - 0.04)) / 2, 0.55, 0]}>
          <boxGeometry args={[0.04, 1.1, depth]} />
          <Paint color={colours.darkWood} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.55, -depth / 2 + 0.01]}>
        <boxGeometry args={[width, 1.1, 0.02]} />
        <Paint color={colours.darkWood} />
      </mesh>
      {[0.02, 0.38, 0.74, 1.08].map((y) => (
        <mesh castShadow key={y} position={[0, y, 0]} receiveShadow>
          <boxGeometry args={[width, 0.04, depth]} />
          <Paint color={colours.wood} />
        </mesh>
      ))}
      {shelves.map((books, shelf) => {
        let x = -width / 2 + 0.06;

        return books.map(([across, tall, cover], index) => {
          const middle = x + across / 2;
          const taken = busy && shelf === 1 && index === 1;

          x += across + 0.01;

          return (
            <mesh
              key={`${shelf}-${index}`}
              name={taken ? "book out" : "book"}
              position={[middle, 0.04 + shelf * 0.36 + tall / 2, taken ? depth / 2 : 0]}
              rotation-z={index === books.length - 1 ? -0.2 : 0}
            >
              <boxGeometry args={[across, tall, depth * 0.8]} />
              <Paint color={cover} />
            </mesh>
          );
        });
      })}
    </group>
  );
};

/** A filing cabinet, its top drawer pulled out while someone rummages in it. */
export const FilingCabinet = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs["filing-cabinet"];

  return (
    <group name="filing cabinet">
      <mesh castShadow position={[0, 0.42, 0]} receiveShadow>
        <boxGeometry args={[width, 0.84, depth]} />
        <Paint color={colours.cabinet} />
      </mesh>
      {[0.14, 0.42, 0.7].map((y, drawer) => {
        const open = busy && drawer === 2;

        return (
          <group
            key={y}
            name={open ? "open drawer" : "drawer"}
            position={[0, y, depth / 2 + (open ? 0.2 : 0)]}
          >
            <mesh>
              <boxGeometry args={[width - 0.06, 0.24, 0.03]} />
              <Paint color={colours.drawer} />
            </mesh>
            <mesh position={[0, 0.04, 0.025]}>
              <boxGeometry args={[0.14, 0.03, 0.03]} />
              <Paint color={colours.leaf} />
            </mesh>
            {open &&
              [-0.12, -0.04, 0.04, 0.12].map((offset) => (
                <mesh key={offset} position={[offset, 0.1, -0.12]} rotation-x={offset * 1.5}>
                  <boxGeometry args={[0.06, 0.14, 0.18]} />
                  <Paint color={colours.paper} />
                </mesh>
              ))}
          </group>
        );
      })}
    </group>
  );
};

/** A workbench with a toolbox, and a lamp that glows while someone works there. */
export const Workbench = ({ busy }: BusyProps) => {
  const { width, depth } = furnitureSpecs.workbench;

  return (
    <group name="workbench">
      <mesh castShadow position={[0, 0.55, 0]} receiveShadow>
        <boxGeometry args={[width, 0.06, depth]} />
        <Paint color={colours.wood} />
      </mesh>
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <mesh
            castShadow
            key={`${side}${end}`}
            position={[(side * (width - 0.1)) / 2, 0.27, (end * (depth - 0.1)) / 2]}
          >
            <boxGeometry args={[0.06, 0.54, 0.06]} />
            <Paint color={colours.darkWood} />
          </mesh>
        )),
      )}
      <mesh castShadow position={[-0.24, 0.65, -0.06]}>
        <boxGeometry args={[0.26, 0.14, 0.18]} />
        <Paint color={colours.terracotta} />
      </mesh>
      <mesh position={[0.05, 0.61, 0.08]} rotation-y={0.4}>
        <boxGeometry args={[0.16, 0.06, 0.1]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <group name={busy ? "lamp lit" : "lamp"} position={[0.3, 0.58, -0.1]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.06, 8]} />
          <Paint color={colours.leaf} />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <Paint
            color={busy ? colours.lamp : colours.paper}
            glow={busy ? colours.lampGlow : null}
          />
        </mesh>
      </group>
    </group>
  );
};

/**
 * A letterbox on a post, its flag up and a letter in its mouth while someone
 * fetches. Wired up to an inbox, its flag stays up while letters wait, a few
 * poking out of its mouth.
 */
export const Letterbox = ({
  busy,
  shows,
}: BusyProps & { readonly shows: Readonly<Record<string, string>> }) => {
  const waiting = Math.min(hookNumber(shows.unread ?? "") ?? 0, 3);
  const flagUp = busy || waiting > 0;

  return (
    <group name="letterbox">
      <mesh castShadow position={[0, 0.32, 0]}>
        <boxGeometry args={[0.06, 0.64, 0.06]} />
        <Paint color={colours.darkWood} />
      </mesh>
      <mesh castShadow position={[0, 0.72, 0]}>
        <boxGeometry args={[0.2, 0.16, 0.32]} />
        <Paint color={colours.glass} />
      </mesh>
      <mesh castShadow position={[0, 0.8, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.1, 0.1, 0.32, 12, 1, false, Math.PI / 2, Math.PI]} />
        <Paint color={colours.glass} />
      </mesh>
      {busy && (
        <mesh name="letter" position={[0, 0.74, 0.17]} rotation-x={-0.3}>
          <boxGeometry args={[0.14, 0.09, 0.01]} />
          <Paint color={colours.paper} />
        </mesh>
      )}
      {waiting > 0 && (
        <group name={`letters waiting: ${waiting}`}>
          {Array.from({ length: waiting }, (_, index) => (
            <mesh
              key={index}
              position={[(index - 1) * 0.015, 0.67 + index * 0.025, 0.19]}
              rotation-y={(index - 1) * 0.15}
            >
              <boxGeometry args={[0.15, 0.012, 0.1]} />
              <Paint color={index % 2 === 0 ? colours.paper : colours.butter} />
            </mesh>
          ))}
        </group>
      )}
      <group
        name={flagUp ? "flag up" : "flag down"}
        position={[0.11, 0.72, -0.08]}
        rotation-x={flagUp ? 0 : Math.PI / 2}
      >
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.015, 0.2, 0.015]} />
          <Paint color={colours.leaf} />
        </mesh>
        <mesh position={[0, 0.17, 0.04]}>
          <boxGeometry args={[0.015, 0.07, 0.08]} />
          <Paint color={colours.terracotta} />
        </mesh>
      </group>
    </group>
  );
};
