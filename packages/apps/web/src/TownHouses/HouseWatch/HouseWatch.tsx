import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";

import {
  type Block,
  type HomePlan,
  meadowGrid,
  type PlotId,
  plotUnder,
  type Spot,
  storeyOf,
} from "@punktown/crib/ground";

import { pointedFloor } from "../../building/pick/pointedFloor";
import type { HudMode } from "../../LifeHud/ModeSwitch/ModeSwitch";
import { type HousesUnder, housesUnder } from "../floorsInView";
import type { OpenHouses, Opening } from "../openHouses";

/** How often it looks again at who's in which house, in seconds. */
const lookEvery = 0.25;

/** How long a house stays open once the pointer has gone, in seconds. */
const staysOpen = 3;

type HouseWatchProps = {
  readonly mode: HudMode;
  readonly home: HomePlan;
  readonly houses: OpenHouses;
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Spot>;
  /** The critter that was picked to look at, or `null` with none. */
  readonly critter: string | null;
  /** Where the piece whose card is open stands, or `null` with none. */
  readonly piece: Spot | null;
  /** The storey being furnished in Buy. */
  readonly floor: number;
};

/** Each house with something in it to see, open at the first floor of it there is among these. */
const openingsFor = (seen: readonly Block[], here: HousesUnder): ReadonlyMap<string, Opening> =>
  seen
    .flatMap((block) => here.sharing(block).map((house) => ({ house, floor: block.storey })))
    .reduce(
      (openings, { house, floor }) =>
        openings.has(house) ? openings : openings.set(house, { floor, capped: false }),
      new Map<string, Opening>(),
    );

/**
 * Opens a house up while there's something in it to see: a critter indoors,
 * the piece or critter whose card is open, or the pointer resting on it. It
 * opens at one floor at a time, since another whole one over that would only
 * hide it: the one the pointer's on, then whichever was asked for, then the
 * highest with anybody on it. In Buy every house is open, at the storey being
 * furnished, and in Build every one is shut, to see the town.
 */
export const HouseWatch = ({
  mode,
  home,
  houses,
  whereabouts,
  critter,
  piece,
  floor,
}: HouseWatchProps) => {
  const { gl } = useThree();
  const onPage = useRef(false);
  /** How long it has been watching, and when it last looked, in seconds. */
  const watch = useRef({ now: 0, looked: -lookEvery });
  const rested = useRef<{ on: Block | null; next: Block | null; until: number }>({
    on: null,
    next: null,
    until: 0,
  });
  const here = useMemo(() => housesUnder(home), [home]);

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

    if (mode === "buy") {
      houses.openAll(floor);
      return;
    }

    if (mode === "build") {
      houses.open(new Map());
      return;
    }

    if (Object.keys(home.town.blocks).length === 0) {
      return;
    }

    /** The floor of a house something's on, going by the nearer end of the stairs while it's on some. */
    const indoors = (at: Spot | null | undefined): readonly Block[] => {
      const up = at == null ? 0 : storeyOf(at);
      const plot = at == null ? null : plotUnder(meadowGrid, home.town, at, Math.floor(up));

      return plot === null ? [] : [{ plot, storey: Math.round(up) }];
    };
    const { current: rest } = rested;

    if (onPage.current) {
      raycaster.setFromCamera(pointer, camera);

      const { origin, direction } = raycaster.ray;
      const openingAt = (plot: PlotId) => {
        const house = here.over(plot);

        return house === null ? null : houses.openingOf(house);
      };
      const next = pointedFloor(home, { from: origin, way: direction }, openingAt);

      // There on two looks running, or passing over a town would open it.
      if (
        next !== null &&
        rest.next?.storey === next.storey &&
        here.over(rest.next.plot) === here.over(next.plot)
      ) {
        rest.on = next;
        rest.until = now + staysOpen;
      }

      rest.next = next;
    }

    houses.open(
      openingsFor(
        [
          ...(rest.on !== null && now < rest.until ? [rest.on] : []),
          ...indoors(piece ?? whereabouts.get(critter ?? "")),
          ...[...whereabouts.values()]
            .flatMap(indoors)
            .sort((one, other) => other.storey - one.storey),
        ],
        here,
      ),
    );
  });

  return null;
};
