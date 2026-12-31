import { useFrame } from "@react-three/fiber";
import { useMemo } from "react";
import { Vector3 } from "three";

import { furnitureSpecs } from "@punktown/crib";
import { apart, type Pose, type Spot, toScale } from "@punktown/crib/ground";
import type { CritterSpecies } from "@punktown/models";

import type { PlacedCritter } from "../../critters/places/critterPlaces";
import { waterLine } from "../../FurnitureModel/BathroomPieces/Washing";
import { useFloorsInView } from "../../TownHouses/floorsInView";
import { figureParts } from "../WalkingCritter/CritterFigure/figureParts";
import { heightAt } from "../whereabouts";

/** How high a shower's tray stands whoever's in it. */
const trayTop = furnitureSpecs.shower.seats[0].rise;

/** How near where it's going a critter has to be before it's blurred: once it's in. */
const arrivedWithin = 0.15;

/**
 * Where the blur sits over a critter washing, and how far it reaches, as
 * it's modelled, by how it washes: over its body in the shower, leaving its face out, and over
 * what of it shows above the water in the bath.
 */
const blurOver: Partial<
  Record<Pose, (body: number) => { readonly middle: number; readonly reach: number }>
> = {
  shower: (body) => ({ middle: trayTop + body + 0.04, reach: body + 0.2 }),
  soak: () => ({ middle: waterLine + 0.1, reach: 0.34 }),
};

type BlurAnchorsProps = {
  /** The blur over each critter, by critter, which the page draws and this keeps over it. */
  readonly blurs: ReadonlyMap<string, HTMLElement>;
  /** Where each critter is going and what it does there. */
  readonly places: readonly PlacedCritter[];
  readonly critters: readonly { readonly id: string; readonly species: CritterSpecies }[];
  /** Where every critter is, as each keeps it while it walks. */
  readonly whereabouts: ReadonlyMap<string, Spot>;
};

/**
 * Keeps a soft blur over each critter in the shower or the bath, for its
 * modesty, as the camera pans and zooms. The blur is on the page rather than
 * in the scene (`BathBlurs`), since only the page can blur what's behind it;
 * every frame this works out where the critter's body falls on screen and
 * how big it looks there, and moves and sizes its blur to match, without a
 * React render. Anyone else's blur, or one whose critter is still on its way
 * in, stays hidden.
 */
export const BlurAnchors = ({ blurs, places, critters, whereabouts }: BlurAnchorsProps) => {
  const { isShown } = useFloorsInView();
  const middle = useMemo(() => new Vector3(), []);
  const edge = useMemo(() => new Vector3(), []);
  const across = useMemo(() => new Vector3(), []);
  const bodies = useMemo(
    () => new Map(critters.map(({ id, species }) => [id, figureParts[species].body])),
    [critters],
  );

  useFrame(({ camera, size }) => {
    across.setFromMatrixColumn(camera.matrixWorld, 0).normalize();

    for (const [id, blur] of blurs) {
      const placed = places.find((place) => place.id === id);
      const over = placed === undefined ? undefined : blurOver[placed.pose];
      const at = whereabouts.get(id);
      const body = bodies.get(id);
      const shown =
        placed !== undefined &&
        over !== undefined &&
        at !== undefined &&
        body !== undefined &&
        apart(at, placed.spot) < arrivedWithin &&
        isShown(at);

      if (!shown) {
        blur.dataset.shown = "false";
        continue;
      }

      const { middle: height, reach } = toScale(over(body));

      middle.set(at.x, heightAt(at) + height, at.z);
      edge.copy(middle).addScaledVector(across, reach);
      middle.project(camera);
      edge.project(camera);

      // Behind the camera, once it's in close, where it would come out upside down.
      if (middle.z > 1) {
        blur.dataset.shown = "false";
        continue;
      }

      const x = ((middle.x + 1) / 2) * size.width;
      const y = ((1 - middle.y) / 2) * size.height;
      const radius = (Math.abs(edge.x - middle.x) / 2) * size.width;

      blur.style.transform = `translate(${x}px, ${y}px)`;
      blur.style.setProperty("--blur-size", `${Math.round(radius * 2)}px`);
      blur.dataset.shown = "true";
    }
  });

  return null;
};
