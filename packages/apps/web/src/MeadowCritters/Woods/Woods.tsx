import { memo } from "react";

import type { MeadowTree } from "@punktown/crib/ground";

import { Tree } from "../../MeadowScenery/Tree/Tree";
import { mixed } from "../../town/look/paints";

/** The greens a tree's leaves run between. */
const leaves = { dark: "#5d9a57", light: "#a9c765" } as const;

/** The trees that have come up by themselves on land nobody's using, and go as soon as somebody does. */
export const Woods = memo(({ trees }: { readonly trees: readonly MeadowTree[] }) => {
  return (
    <group name="woods">
      {trees.map(({ at, scale, shade }) => (
        <Tree
          color={mixed(leaves.dark, leaves.light, shade)}
          key={`${at.x} ${at.z}`}
          position={[at.x, -0.02, at.z]}
          scale={scale}
        />
      ))}
    </group>
  );
});
