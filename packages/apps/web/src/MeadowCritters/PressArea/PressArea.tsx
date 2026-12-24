type PressAreaProps = {
  /** How tall whoever it's round is, as they're modelled. */
  readonly height: number;
  readonly radius: number;
};

/**
 * An unseen margin round somebody small, so a click or a fingertip that only
 * just misses them still presses them, on a phone above all, where a critter
 * across the village is narrower than a finger.
 */
export const PressArea = ({ height, radius }: PressAreaProps) => {
  return (
    <mesh name="press area" position-y={height / 2}>
      <cylinderGeometry args={[radius, radius, height, 8]} />
      <meshBasicMaterial depthWrite={false} opacity={0} transparent />
    </mesh>
  );
};
