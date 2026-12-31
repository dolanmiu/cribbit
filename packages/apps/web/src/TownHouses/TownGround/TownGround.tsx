import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";

import { meadowGrid, type Path, type Town } from "@punktown/crib/ground";

import { PatternMaterial } from "../../PatternMaterial/PatternMaterial";
import type { PatternName } from "../../PatternMaterial/patterns";
import { sceneLevels } from "../../sceneLevels";
import { townColours } from "../../town/look/paints";
import { floorsOf, pavingOf } from "../../town/paving";

/** Flat pieces, each filled out from its first corner, as one geometry looking up. */
const flatGeometry = (pieces: readonly Path[]): BufferGeometry => {
  const geometry = new BufferGeometry();
  const corners = pieces.flat();
  const firsts = pieces.map((_, index) =>
    pieces.slice(0, index).reduce((sum, piece) => sum + piece.length, 0),
  );

  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(corners.flatMap(({ x, z }) => [x, 0, z])), 3),
  );
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(corners.flatMap(() => [0, 1, 0])), 3),
  );
  geometry.setIndex(
    pieces.flatMap((piece, index) =>
      piece
        .slice(2)
        .flatMap((_, step) => [firsts[index], firsts[index] + step + 2, firsts[index] + step + 1]),
    ),
  );

  return geometry;
};

type LaidProps = {
  readonly name: string;
  readonly pieces: readonly Path[];
  readonly level: number;
  readonly colour: string;
  readonly pattern: PatternName;
};

const Laid = ({ name, pieces, level, colour, pattern }: LaidProps) => {
  const geometry = useMemo(() => flatGeometry(pieces), [pieces]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh geometry={geometry} name={name} position-y={level} receiveShadow>
      <PatternMaterial color={colour} pattern={pattern} />
    </mesh>
  );
};

type TownGroundProps = { readonly town: Town };

/** What the town lies on: boards inside every house, and paving along every path. */
export const TownGround = ({ town }: TownGroundProps) => {
  const floors = useMemo(() => floorsOf(meadowGrid, town), [town]);
  const paving = useMemo(() => pavingOf(meadowGrid, town), [town]);

  return (
    <>
      {floors.length > 0 && (
        <Laid
          colour={townColours.floor}
          level={sceneLevels.floor}
          name="floors"
          pattern="boards"
          pieces={floors}
        />
      )}
      {paving.length > 0 && (
        <Laid
          colour={townColours.paving}
          level={sceneLevels.paving}
          name="paving"
          pattern="paving"
          pieces={paving}
        />
      )}
    </>
  );
};
