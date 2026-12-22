import { memo, useMemo } from "react";

import type { Path } from "../../building/geometry/polyline";
import type { WallView } from "../../building/mode/planViews";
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
  const [{ part, tone }] = pieces;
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
    <mesh castShadow={tone === "solid" && casting.has(part)} geometry={geometry} name={part}>
      <WallMaterial house={house} part={part} tone={tone} />
    </mesh>
  );
};

type WallBodyProps = {
  view: WallView;
};

/**
 * One wall following its path, curved or straight, with its fittings cut in
 * and its trim round them. Walls cast shadows but do not receive them, which
 * would stripe their faces. Memoised, so walls a gesture leaves alone are not
 * redrawn.
 */
export const WallBody = memo(({ view }: WallBodyProps) => {
  const parts = useMemo(() => {
    const pieces = [...wallPieces(view), ...wallTrim(view)];
    const madeOf = ({ part, tone }: WallPiece) => `${part} ${tone}`;

    return [...new Set(pieces.map(madeOf))].map((key) => ({
      key,
      pieces: pieces.filter((piece) => madeOf(piece) === key),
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
