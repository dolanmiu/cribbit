import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { Group } from "three";

import {
  apart,
  arrivingIn,
  endNotReached,
  householdScale,
  type Journey,
  journeyAt,
  planJourney,
  standingAt,
  type Target,
  targetsAhead,
  type Town,
  turnToward,
  type WalkedFloors,
  type Yard,
} from "@punktown/crib/ground";
import type { CritterSpecies } from "@punktown/models";

import type { Aura } from "../../critters/needs/aura";
import { phaseOf } from "../../critters/phaseOf";
import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { stopTarget, type Trip } from "../../critters/trips/trips";
import { nodPitch, postureAt, restingPosture } from "../../critters/walking/poses";
import { pressHandlers } from "../../pressHandlers";
import { useFloorsInView } from "../../TownHouses/floorsInView";
import { PressArea } from "../PressArea/PressArea";
import { depthAt, heightAt, settling, type Whereabout } from "../whereabouts";
import { CritterFigure } from "./CritterFigure/CritterFigure";
import { figureHeights } from "./CritterFigure/figureHeights";
import { Freshness } from "./Freshness/Freshness";
import { HeldFood } from "./HeldFood/HeldFood";
import { HeldKit } from "./HeldKit/HeldKit";
import { NeedsYouCue } from "./NeedsYouCue/NeedsYouCue";

/** The height of the grass, where a critter's feet rest. */
const ground = -0.03;

/** How far above a critter's head its "needs you" or "work to look over" dot floats. */
const cueGap = 0.24;

/** How close a passing critter comes before the two nod hello, and how long before they nod again. */
const nodReach = 0.7;
const nodAgainAfter = 5;

/** How quickly a critter leans into or out of a pose, per second. */
const leanRate = 8;

/** How long a critter takes to climb up into a bed or an armchair, in seconds. */
const climbFor = 0.3;

/** How long a critter making a meal stops at a step it was late for, on its way to the next, in seconds. */
const catchUpFor = 1.2;

/** Where a critter holds what it carries, as it's modelled: in front of it, at this much of its height. */
const carryReach = 0.34;
const carryHeight = 0.38;

/** How near its middle a press has to be, as it's modelled: a little wider than it is. */
const pressRadius = 0.7;

/** Where a critter is finally going, and what it does once there. */
const destinationOf = (placed: PlacedCritter): Target => {
  return {
    spot: placed.spot,
    facing: placed.facing,
    linger: 0,
    pose: placed.pose,
  };
};

type WalkingCritterProps = {
  readonly species: CritterSpecies;
  readonly placed: PlacedCritter;
  /** Its place in the household, which spaces it from others at the board or tray. */
  readonly slot: number;
  /** Where it calls on the way: the task board, the out-tray, or nowhere. */
  readonly trip: Trip | null;
  /** Where the board and the tray are for it to call at. */
  readonly yard: Yard;
  /** What's land, and so where it has to swim. */
  readonly town: Town;
  /** Everything it walks around on each floor, and the stairs between them: walls, the desks, the board, the tray and the water's edge. */
  readonly floors: WalkedFloors;
  /** Where every critter is, which each keeps up to date, so passers-by can nod to each other. */
  readonly whereabouts: Map<string, Whereabout>;
  /** Skip walking, bobbing and small moments, for people who ask for less motion. */
  readonly still: boolean;
  /** What clicking it does in this mode, if anything: in Live, it opens its card. */
  readonly onChoose: ((critterId: string) => void) | null;
  /** Stink while it's grubby, or sparkles fresh from a wash; `null` for neither. */
  readonly aura?: Aura | null;
};

/**
 * One critter, which walks to wherever its status sends it, calling at the
 * task board or out-tray on the way when a task begins or ends, and then
 * shows what it's doing there, with the tray's "needs you" dot over its head
 * while it waits on someone, or a pond-teal one while it brings finished work
 * to look over. Along the way it nods to critters it passes, and
 * it turns to look at you when you point at it. Clicking it in Live opens its
 * card, so a critter that needs you is one click from its question.
 *
 * It moves in `useFrame` from refs, so walking never re-renders React. It
 * keeps its own clock from frame times, so it starts out standing wherever it
 * belongs when the meadow opens, and a new journey always starts from
 * wherever it has got to, even halfway along another, keeping any calls it
 * hasn't made yet unless it's hurrying to you. Upstairs and down it goes by the
 * stairs, and it's only there to see while its floor is. Off to use one of its agent's
 * tools, it gets there just as its runner lets the tool start. With no way
 * there on land it swims, up to its shoulders in the sea. Making a meal, it carries
 * what one step left it (groceries, a bowl, a pan, a plate) on its way to the
 * next, and sets it down once there. A step the clock moves it on from
 * before it gets there it still calls at, briefly, so it never skips the
 * fridge on its way to the stove. Once at the towel rail or the basin it
 * takes up a towel or a toothbrush, and it trails stink while it's grubby, or
 * sparkles fresh from a wash.
 */
export const WalkingCritter = ({
  species,
  placed,
  slot,
  trip,
  yard,
  town,
  floors,
  whereabouts,
  still,
  onChoose,
  aura = null,
}: WalkingCritterProps) => {
  const { isShown, isInReach } = useFloorsInView();
  const body = useRef<Group>(null);
  const carried = useRef<Group>(null);
  const kit = useRef<Group>(null);
  const clock = useRef(0);
  const journey = useRef<Journey>(standingAt(destinationOf(placed)));
  const routed = useRef({ to: placed.spot, trip: trip?.id ?? null, step: placed.step });
  const lastNod = useRef(-Infinity);
  const pointedAt = useRef(false);
  const sunk = useRef<number | null>(null);
  const [start] = useState(placed);
  const phase = phaseOf(placed.id, 10);

  useEffect(
    () => () => {
      whereabouts.delete(placed.id);
    },
    [whereabouts, placed.id],
  );

  useFrame(({ camera }, delta) => {
    const group = body.current;

    if (group === null) {
      return;
    }

    clock.current += delta;

    const now = clock.current;
    const tripId = trip?.id ?? null;
    const destination = destinationOf(placed);

    if (apart(routed.current.to, placed.spot) > 0 || routed.current.trip !== tripId) {
      const here = journeyAt(journey.current, now - journey.current.setOff);
      const newStops = routed.current.trip === tripId ? [] : (trip?.stops ?? []);
      const lateFor =
        routed.current.step !== null && placed.step !== null
          ? endNotReached(journey.current, here, catchUpFor)
          : [];
      // One that needs you hurries over, and so does one whose agent's tool waits on it.
      const calls =
        placed.place === "you" || placed.arriveIn !== undefined
          ? []
          : [
              ...targetsAhead(journey.current, here),
              ...lateFor,
              ...newStops.flatMap((stop) => stopTarget(stop, slot, yard) ?? []),
            ];

      const way = planJourney(floors, here.at, [...calls, destination], now);

      journey.current = still
        ? standingAt(destination, now)
        : placed.arriveIn === undefined
          ? way
          : arrivingIn(way, placed.arriveIn);
      routed.current = { to: placed.spot, trip: tripId, step: placed.step };
    }

    const point = journeyAt(journey.current, now - journey.current.setOff);
    const legs = journey.current.legs;
    // The last leg ends where the critter belongs, which can change what it
    // does there without moving it, as when its agent stops writing to think.
    const pose = point.leg === legs.length - 1 ? destination.pose : legs[point.leg].target.pose;
    const arrived = point.since !== null;
    // Only once it's where it belongs does it climb up into a seat.
    const settled = arrived && point.leg === legs.length - 1;
    const rise = settled ? placed.rise * Math.min(1, (point.since ?? 0) / climbFor) : 0;
    const depth = depthAt(town, point.at, figureHeights[species] * householdScale);
    // In the sea it treads water, whatever it would do there on land.
    const doing = depth === 0 || pose === "splash" ? pose : "swim";
    const posture =
      still || (!arrived && depth === 0)
        ? restingPosture
        : postureAt(doing, arrived ? (point.since ?? 0) : now, phase);
    const looking = arrived && pointedAt.current;
    const facing = looking
      ? Math.atan2(camera.position.x - point.at.x, camera.position.z - point.at.z)
      : point.facing + (arrived ? posture.turn : 0);

    sunk.current = still || sunk.current === null ? depth : settling(sunk.current, depth, delta);
    whereabouts.set(placed.id, { ...point.at, sunk: sunk.current });

    if (carried.current !== null) {
      carried.current.visible = !settled;
    }

    if (kit.current !== null) {
      kit.current.visible = settled;
    }

    if (!still && !arrived && now - lastNod.current > nodAgainAfter) {
      const passing = [...whereabouts].some(
        ([id, at]) => id !== placed.id && apart(at, point.at) < nodReach,
      );

      lastNod.current = passing ? now : lastNod.current;
    }

    const pitch = posture.pitch + (still ? 0 : nodPitch(now - lastNod.current));
    const ease = Math.min(1, delta * leanRate);

    group.position.set(
      point.at.x,
      ground +
        heightAt(point.at) +
        sunk.current +
        (still ? placed.rise : point.lift + posture.lift * householdScale + rise),
      point.at.z,
    );
    group.visible = isShown(point.at, group.visible);
    group.rotation.y = still ? facing : turnToward(group.rotation.y, facing, delta);
    group.rotation.x += (pitch - group.rotation.x) * (still ? 1 : ease);
    group.scale
      .set(1 - posture.stretch / 2, 1 + posture.stretch, 1 - posture.stretch / 2)
      .multiplyScalar(householdScale);
  });

  return (
    <group
      name={`critter ${placed.id}`}
      onPointerOut={() => (pointedAt.current = false)}
      onPointerOver={(event) => {
        if (!isInReach(whereabouts.get(placed.id) ?? placed.spot)) {
          return;
        }

        event.stopPropagation();
        pointedAt.current = true;
      }}
      {...pressHandlers(onChoose === null ? null : () => onChoose(placed.id), () =>
        isInReach(whereabouts.get(placed.id) ?? placed.spot),
      )}
      position={[start.spot.x, ground + heightAt(start.spot), start.spot.z]}
      ref={body}
      rotation-order="YXZ"
      rotation-y={start.facing}
      scale={householdScale}
    >
      <CritterFigure species={species} />
      {onChoose !== null && <PressArea height={figureHeights[species]} radius={pressRadius} />}
      <group name="held kit" ref={kit} visible={false}>
        <HeldKit pose={placed.pose} species={species} />
      </group>
      {aura !== null && <Freshness aura={aura} species={species} still={still} />}
      {placed.holding !== null && (
        <group
          position={[0, figureHeights[species] * carryHeight, carryReach]}
          ref={carried}
          visible={false}
        >
          <HeldFood holding={placed.holding} />
        </group>
      )}
      {(placed.place === "you" || placed.place === "bringing") && (
        <NeedsYouCue
          height={figureHeights[species] + cueGap / householdScale}
          reason={placed.place === "you" ? "needs you" : "work to look over"}
          still={still}
        />
      )}
    </group>
  );
};
