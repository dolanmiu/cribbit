import { Paint } from "../Paint";
import { furnitureColours as colours } from "../palette";

/**
 * How high a kitchen worktop stands, a touch above the workbench, so a run of
 * counters, a sink and a stove line up and whatever stands on one sits on it.
 */
export const worktop = 0.58;

type CupboardProps = {
  readonly width: number;
  readonly depth: number;
  /** How many doors run along its front; an oven draws its own door instead. */
  readonly doors: number;
  /** Whether a row of drawers runs over the doors; a stove keeps its knobs there. */
  readonly drawers?: boolean;
  readonly body?: string;
  /** Its top: a stone worktop, or a hob's enamel. */
  readonly top?: string;
};

/**
 * The cupboard every worktop stands on: a sage body on a dark plinth, pale
 * doors with brass knobs, and a stone top at `worktop`. The counter, the
 * mixer's stand, the sink and the cookers share it, so a kitchen built from
 * them reads as one fitted run.
 */
export const Cupboard = ({
  width,
  depth,
  doors,
  drawers = false,
  body = colours.cabinet,
  top = colours.stone,
}: CupboardProps) => {
  const front = depth / 2 - 0.04;
  const span = width - 0.08;
  const across = span / Math.max(doors, 1);

  return (
    <>
      <mesh position={[0, 0.02, -0.03]}>
        <boxGeometry args={[width - 0.08, 0.04, depth - 0.12]} />
        <Paint color={colours.leaf} />
      </mesh>
      <mesh castShadow position={[0, 0.29, -0.02]} receiveShadow>
        <boxGeometry args={[width - 0.02, 0.5, depth - 0.04]} />
        <Paint color={body} />
      </mesh>
      {Array.from({ length: doors }, (_, door) => {
        const knobSide = doors === 1 || door < doors / 2 ? 1 : -1;

        return (
          <group key={door} position={[-span / 2 + (door + 0.5) * across, 0, front]}>
            <mesh position={[0, 0.25, 0.01]}>
              <boxGeometry args={[across - 0.03, 0.34, 0.02]} />
              <Paint color={colours.drawer} />
            </mesh>
            <mesh position={[knobSide * (across / 2 - 0.06), 0.36, 0.03]}>
              <sphereGeometry args={[0.018, 8, 6]} />
              <Paint color={colours.brass} />
            </mesh>
            {drawers && (
              <>
                <mesh position={[0, 0.48, 0.01]}>
                  <boxGeometry args={[across - 0.03, 0.07, 0.02]} />
                  <Paint color={colours.drawer} />
                </mesh>
                <mesh position={[0, 0.48, 0.025]}>
                  <boxGeometry args={[0.08, 0.015, 0.015]} />
                  <Paint color={colours.brass} />
                </mesh>
              </>
            )}
          </group>
        );
      })}
      <mesh castShadow position={[0, worktop - 0.02, 0]} receiveShadow>
        <boxGeometry args={[width, 0.04, depth]} />
        <Paint color={top} />
      </mesh>
    </>
  );
};
