import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";

import {
  type HomePlan,
  housesOf,
  meadowGrid,
  plotAt,
  type PlotId,
  type Vec2,
} from "@cribbit/crib/ground";

import { pickTarget } from "../../building/pick/pickTarget";
import type { HudMode } from "../../LifeHud/ModeSwitch/ModeSwitch";
import type { OpenHouses } from "../openHouses";

/** How often it looks again at who's in which house, in seconds. */
const lookEvery = 0.25;

/** How many looks in a row the pointer has to rest on a house for it to open, so passing over a town leaves it shut. */
const looksToOpen = 2;

/** How long a house stays open once the pointer has gone, in seconds. */
const staysOpen = 3;

type HouseWatchProps = {
  readonly mode: HudMode;
  readonly home: HomePlan;
  readonly houses: OpenHouses;
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Vec2>;
  /** Where the piece whose card is open stands, or `null` with none. */
  readonly piece: Vec2 | null;
};

/**
 * Opens a house up while there's something in it to see: a critter indoors,
 * the piece whose card is open, or the pointer resting on it. In Buy every
 * house is open, to furnish, and in Build every one is shut, to see the town.
 */
export const HouseWatch = ({ mode, home, houses, whereabouts, piece }: HouseWatchProps) => {
  const { gl } = useThree();
  const onPage = useRef(false);
  /** How long it has been watching, and when it last looked, in seconds. */
  const watch = useRef({ now: 0, looked: -lookEvery });
  const rested = useRef({ on: null as string | null, looks: 0, until: 0 });
  const houseOn = useMemo(
    () =>
      new Map<PlotId, string>(
        housesOf(meadowGrid, home.town).flatMap(({ id, plots }) =>
          plots.map((plot) => [plot, id] as const),
        ),
      ),
    [home],
  );

  useEffect(() => {
    const canvas = gl.domElement;
    const onMove = (event: PointerEvent) => {
      // Not while a button is down, which is the view being turned.
      onPage.current = event.buttons === 0;
    };
    const onLeave = () => {
      onPage.current = false;
    };

    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerleave", onLeave);

    return () => {
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, [gl]);

  useFrame(({ pointer, camera, raycaster }, delta) => {
    watch.current.now += delta;

    const { now, looked } = watch.current;

    if (now - looked < lookEvery) {
      return;
    }

    watch.current.looked = now;

    if (mode !== "live") {
      houses.open(mode === "buy" ? "all" : new Set());
      return;
    }

    if (houseOn.size === 0) {
      return;
    }

    const inside = [...whereabouts.values(), ...(piece === null ? [] : [piece])].flatMap((at) => {
      const plot = plotAt(meadowGrid, at);

      return plot === null ? [] : (houseOn.get(plot.id) ?? []);
    });
    let on: string | null = null;

    if (onPage.current) {
      raycaster.setFromCamera(pointer, camera);

      const { origin, direction } = raycaster.ray;
      const target = pickTarget(home, { from: origin, way: direction })?.target;

      on = target?.kind === "block" ? (houseOn.get(target.block.plot) ?? null) : null;
    }

    const { current: rest } = rested;

    if (on !== null) {
      rest.looks = rest.on === on ? rest.looks + 1 : 1;
      rest.on = on;
      rest.until = rest.looks >= looksToOpen ? now + staysOpen : rest.until;
    }

    houses.open(
      new Set([
        ...inside,
        ...(rest.on !== null && rest.looks >= looksToOpen && now < rest.until ? [rest.on] : []),
      ]),
    );
  });

  return null;
};
