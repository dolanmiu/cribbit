import { type BufferGeometry, ConeGeometry, CylinderGeometry } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const blades = 3;

/** A blade a unit long from the hub, narrowing to its tip and twisted a little to catch the wind. */
const blade = (index: number): BufferGeometry =>
  new CylinderGeometry(0.022, 0.078, 0.94, 4)
    .scale(0.28, 1, 1)
    .rotateY(0.35)
    .translate(0, 0.53, 0)
    .rotateX((index / blades) * Math.PI * 2);

/**
 * The part of a wind wheel that turns, with its blades a unit long, facing
 * along the x axis: the way every flag in the town blows. Every wheel is the
 * same shape, so they share this one.
 */
export const rotor: BufferGeometry = mergeGeometries([
  ...Array.from({ length: blades }, (_, index) => blade(index)),
  new ConeGeometry(0.085, 0.2, 8).rotateZ(-Math.PI / 2).translate(0.07, 0, 0),
]).translate(0.17, 0, 0);
