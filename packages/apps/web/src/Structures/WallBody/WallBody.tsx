import { memo, useMemo } from "react";

import type { Path } from "@punktown/crib/ground";

import type { WallView } from "../../building/plan/planView";
import { joinRibbons, ribbonArrays } from "../../ribbon/ribbon";
import { useGeometryOf } from "../../ribbon/useRibbonGeometry";
import { type WallPart, type WallPiece, wallPieces, wallSize, wallTrim } from "../wallGeometry";
import { WallMaterial } from "../WallMaterial";

/** What a wall casts its shadow with. Its trim is too thin to change the shape of it. */
const casting: ReadonlySet<WallPart> = new Set(["wall", "door", "glass"]);

type PartMeshProps = {
  readonly path: Path;
  readonly house: string | null;
  /** Pieces made of the same thing, and at least one of them. */
  readonly pieces: readonly WallPiece[];
};

/** Every piece of a wall made of one thing, drawn in one go, since a window's frame alone is six. */
const PartMesh = ({ path, house, pieces }: PartMeshProps) => {
  const [{ part }] = pieces;
  const arrays = useMemo(
    () =>
      joinRibbons(
        pieces.map(({ along, up, depth }) =>
          ribbonArrays(path, along, up, wallSize.thickness * depth),
        ),
      ),
    [path, pieces],
  );
  const geometry = useGeometryOf(arrays);

  return (
    <mesh castShadow={casting.has(part)} geometry={geometry} name={part}>
      <WallMaterial house={house} part={part} />
    </mesh>
  );
};

type WallBodyProps = {
  view: WallView;
};

/**
 * One wall following its path, curved or straight, with its fittings cut in
 * and its trim round them. Walls cast shadows but do not receive them, which
 * would stripe their faces. Memoised, so walls a stroke leaves alone are not
 * redrawn.
 */
export const WallBody = memo(({ view }: WallBodyProps) => {
  const parts = useMemo(() => {
    const pieces = [...wallPieces(view), ...wallTrim(view)];

    return [...new Set(pieces.map(({ part }) => part))].map((part) => ({
      key: part,
      pieces: pieces.filter((piece) => piece.part === part),
    }));
  }, [view]);

  return (
    <group name={`wall ${view.id}`}>
      {parts.map(({ key, pieces }) => (
        <PartMesh house={view.house} key={key} path={view.path} pieces={pieces} />
      ))}
    </group>
  );
});
