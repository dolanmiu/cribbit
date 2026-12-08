/** The most sheets a stack shows, so a long queue reads as "a lot" without towering. */
export const tallestStack = 8;

const sheet = 0.014;

type PaperStackProps = {
  readonly sheets: number;
  readonly position: readonly [number, number, number];
};

/**
 * A stack of paper, one sheet for each piece of work, each a little askew so
 * it reads as a pile at a glance. Used for the work waiting on a desk and the
 * finished work in the out-tray.
 */
export const PaperStack = ({ sheets, position }: PaperStackProps) => {
  const shown = Math.min(sheets, tallestStack);

  return (
    <group name="papers" position={[...position]}>
      {Array.from({ length: shown }, (_, index) => (
        <mesh
          key={index}
          name="sheet"
          position={[0, sheet * (index + 0.5), 0]}
          rotation-y={((index * 7) % 5) * 0.07 - 0.14}
        >
          <boxGeometry args={[0.2, sheet * 0.7, 0.15]} />
          <meshToonMaterial color={index % 2 === 0 ? "#fff9e8" : "#f6eedb"} />
        </mesh>
      ))}
    </group>
  );
};
