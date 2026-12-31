import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { Vector3 } from "three";

import { householdScale } from "@punktown/crib/ground";
import type { CritterSpecies } from "@punktown/models";

import { useFloorsInView } from "../../TownHouses/floorsInView";
import { figureHeights } from "../WalkingCritter/CritterFigure/figureHeights";
import { heightAt, type Whereabouts } from "../whereabouts";
import { bubbleLean, type ScreenPoint } from "./bubbleLean";

/** How far above a critter's head the tail of its speech bubble points. */
const bubbleGap = 0.16;

type SpeechAnchorsProps = {
  /** Each speech bubble showing, by the critter it's over. */
  readonly bubbles: ReadonlyMap<string, HTMLElement>;
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: Whereabouts;
  readonly critters: readonly { readonly id: string; readonly species: CritterSpecies }[];
};

/**
 * Keeps each speech bubble over its critter's head as it walks and the camera
 * pans. The bubbles are paper on the page rather than in the scene, so their
 * words stay readable at any zoom; every frame this works out where each
 * critter's head falls on screen and moves its bubble there, without a
 * React render. Bubbles over heads close together lean apart (`bubbleLean`),
 * as the two critters chatting on the bench would otherwise cover each other's.
 */
export const SpeechAnchors = ({ bubbles, whereabouts, critters }: SpeechAnchorsProps) => {
  const { isShown } = useFloorsInView();
  const head = useMemo(() => new Vector3(), []);
  const onScreen = useMemo(() => new Map<string, ScreenPoint>(), []);
  const heights = useMemo(
    () =>
      new Map(
        critters.map(({ id, species }) => [
          id,
          figureHeights[species] * householdScale + bubbleGap,
        ]),
      ),
    [critters],
  );

  useFrame(({ camera, size }) => {
    onScreen.clear();

    for (const [id, bubble] of bubbles) {
      const at = whereabouts.get(id);
      const height = heights.get(id);

      if (at === undefined || height === undefined || !isShown(at)) {
        bubble.style.visibility = "hidden";
        continue;
      }

      head.set(at.x, heightAt(at) + height + (at.sunk ?? 0), at.z).project(camera);

      // Behind the camera, once it's in close, where it would come out upside down.
      if (head.z > 1) {
        bubble.style.visibility = "hidden";
        continue;
      }

      const point = { x: ((head.x + 1) / 2) * size.width, y: ((1 - head.y) / 2) * size.height };

      onScreen.set(id, point);
      bubble.style.transform = `translate(${point.x}px, ${point.y}px)`;
      bubble.style.visibility = "visible";
    }

    for (const id of onScreen.keys()) {
      const bubble = bubbles.get(id);
      const lean = bubbleLean(id, onScreen);

      // Only touched when it changes, so a still meadow restyles nothing.
      if (bubble !== undefined && bubble.dataset.lean !== lean) {
        bubble.dataset.lean = lean;
      }
    }
  });

  return null;
};
