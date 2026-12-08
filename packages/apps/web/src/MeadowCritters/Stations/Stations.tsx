import type { ReactNode } from "react";

import { type StationKind, stations } from "../../critters/places/stations";

const wood = "#d4a47c";
const darkWood = "#a97c5a";
const paper = "#fff9e8";
const sage = "#86b57f";
const terracotta = "#b4756b";
const glass = "#8dbcc0";
const butter = "#f1c96e";
const lilac = "#c992bd";

/** The books along each shelf, left to right: how wide and tall each is, and its cover. */
const shelves: readonly (readonly (readonly [number, number, string])[])[] = [
  [
    [0.08, 0.26, terracotta],
    [0.06, 0.3, sage],
    [0.09, 0.24, lilac],
    [0.07, 0.28, glass],
    [0.1, 0.22, butter],
    [0.06, 0.3, terracotta],
  ],
  [
    [0.07, 0.24, glass],
    [0.09, 0.3, butter],
    [0.06, 0.26, sage],
    [0.08, 0.28, lilac],
    [0.07, 0.25, terracotta],
  ],
  [
    [0.1, 0.27, sage],
    [0.06, 0.24, lilac],
    [0.08, 0.3, glass],
    [0.07, 0.26, butter],
  ],
];

/** A station's spot in the yard, turned to face where critters stand to use it. */
function Placed({ kind, children }: { readonly kind: StationKind; readonly children: ReactNode }) {
  const { at, facing } = stations[kind];

  return (
    <group position={[at.x, -0.03, at.z]} rotation-y={facing}>
      {children}
    </group>
  );
}

/** A tall bookshelf for reading, its front facing +z. One book is out while someone reads. */
function Bookshelf({ busy }: { readonly busy: boolean }) {
  const width = stations.reading.size.depth;
  const depth = stations.reading.size.width;

  return (
    <group name="bookshelf">
      {[-1, 1].map((side) => (
        <mesh castShadow key={side} position={[(side * (width - 0.04)) / 2, 0.55, 0]}>
          <boxGeometry args={[0.04, 1.1, depth]} />
          <meshToonMaterial color={darkWood} />
        </mesh>
      ))}
      <mesh castShadow position={[0, 0.55, -depth / 2 + 0.01]}>
        <boxGeometry args={[width, 1.1, 0.02]} />
        <meshToonMaterial color={darkWood} />
      </mesh>
      {[0.02, 0.38, 0.74, 1.08].map((y) => (
        <mesh castShadow key={y} position={[0, y, 0]} receiveShadow>
          <boxGeometry args={[width, 0.04, depth]} />
          <meshToonMaterial color={wood} />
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
              <meshToonMaterial color={cover} />
            </mesh>
          );
        });
      })}
    </group>
  );
}

/** A filing cabinet for searching, its top drawer pulled out while someone rummages in it. */
function FilingCabinet({ busy }: { readonly busy: boolean }) {
  const width = stations.searching.size.depth;
  const depth = stations.searching.size.width;

  return (
    <group name="filing cabinet">
      <mesh castShadow position={[0, 0.42, 0]} receiveShadow>
        <boxGeometry args={[width, 0.84, depth]} />
        <meshToonMaterial color="#9fb59a" />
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
              <meshToonMaterial color="#c3d4bc" />
            </mesh>
            <mesh position={[0, 0.04, 0.025]}>
              <boxGeometry args={[0.14, 0.03, 0.03]} />
              <meshToonMaterial color="#53675b" />
            </mesh>
            {open &&
              [-0.12, -0.04, 0.04, 0.12].map((offset) => (
                <mesh key={offset} position={[offset, 0.1, -0.12]} rotation-x={offset * 1.5}>
                  <boxGeometry args={[0.06, 0.14, 0.18]} />
                  <meshToonMaterial color={paper} />
                </mesh>
              ))}
          </group>
        );
      })}
    </group>
  );
}

/** A workbench for running commands, with a toolbox and a lamp that glows while someone works there. */
function Workbench({ busy }: { readonly busy: boolean }) {
  const width = stations.running.size.depth;
  const depth = stations.running.size.width;

  return (
    <group name="workbench">
      <mesh castShadow position={[0, 0.55, 0]} receiveShadow>
        <boxGeometry args={[width, 0.06, depth]} />
        <meshToonMaterial color={wood} />
      </mesh>
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <mesh
            castShadow
            key={`${side}${end}`}
            position={[(side * (width - 0.1)) / 2, 0.27, (end * (depth - 0.1)) / 2]}
          >
            <boxGeometry args={[0.06, 0.54, 0.06]} />
            <meshToonMaterial color={darkWood} />
          </mesh>
        )),
      )}
      <mesh castShadow position={[-0.24, 0.65, -0.06]}>
        <boxGeometry args={[0.26, 0.14, 0.18]} />
        <meshToonMaterial color={terracotta} />
      </mesh>
      <mesh position={[0.05, 0.61, 0.08]} rotation-y={0.4}>
        <boxGeometry args={[0.16, 0.06, 0.1]} />
        <meshToonMaterial color={darkWood} />
      </mesh>
      <group name={busy ? "lamp lit" : "lamp"} position={[0.3, 0.58, -0.1]}>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.06, 8]} />
          <meshToonMaterial color="#53675b" />
        </mesh>
        <mesh position={[0, 0.14, 0]}>
          <sphereGeometry args={[0.07, 10, 8]} />
          <meshToonMaterial
            color={busy ? "#ffe7a3" : paper}
            emissive={busy ? "#ffcf6b" : "#000000"}
            emissiveIntensity={busy ? 0.8 : 0}
          />
        </mesh>
      </group>
    </group>
  );
}

/** The mailbox out behind the task board, where agents fetch from the web, its flag up while someone does. */
function Mailbox({ busy }: { readonly busy: boolean }) {
  return (
    <group name="mailbox">
      <mesh castShadow position={[0, 0.32, 0]}>
        <boxGeometry args={[0.06, 0.64, 0.06]} />
        <meshToonMaterial color={darkWood} />
      </mesh>
      <mesh castShadow position={[0, 0.72, 0]}>
        <boxGeometry args={[0.2, 0.16, 0.32]} />
        <meshToonMaterial color={glass} />
      </mesh>
      <mesh castShadow position={[0, 0.8, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.1, 0.1, 0.32, 12, 1, false, Math.PI / 2, Math.PI]} />
        <meshToonMaterial color={glass} />
      </mesh>
      {busy && (
        <mesh name="letter" position={[0, 0.74, 0.17]} rotation-x={-0.3}>
          <boxGeometry args={[0.14, 0.09, 0.01]} />
          <meshToonMaterial color={paper} />
        </mesh>
      )}
      <group
        name={busy ? "flag up" : "flag down"}
        position={[0.11, 0.72, -0.08]}
        rotation-x={busy ? 0 : Math.PI / 2}
      >
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.015, 0.2, 0.015]} />
          <meshToonMaterial color="#53675b" />
        </mesh>
        <mesh position={[0, 0.17, 0.04]}>
          <boxGeometry args={[0.015, 0.07, 0.08]} />
          <meshToonMaterial color={terracotta} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Where critters go to do what their agents are doing: the bookshelf, the
 * filing cabinet and the workbench along the far side of the work yard, and
 * the mailbox behind the task board. Each shows when someone is using it, so
 * the yard reads at a glance even where critters stand in each other's way.
 */
export function Stations({ busy }: { readonly busy: ReadonlySet<StationKind> }) {
  return (
    <group name="stations">
      <Placed kind="reading">
        <Bookshelf busy={busy.has("reading")} />
      </Placed>
      <Placed kind="searching">
        <FilingCabinet busy={busy.has("searching")} />
      </Placed>
      <Placed kind="running">
        <Workbench busy={busy.has("running")} />
      </Placed>
      <Placed kind="fetching">
        <Mailbox busy={busy.has("fetching")} />
      </Placed>
    </group>
  );
}
