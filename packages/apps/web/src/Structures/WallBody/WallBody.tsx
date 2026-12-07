import { memo } from "react";

import type { Path } from "../../building/geometry/polyline";
import type { WallView } from "../../building/mode/planViews";
import { useRibbonGeometry } from "../useRibbonGeometry";
import { type WallPiece, wallPieces, wallSize } from "../wallGeometry";
import { WallMaterial } from "../WallMaterial";

function WallPieceMesh({ path, piece }: { path: Path; piece: WallPiece }) {
  const geometry = useRibbonGeometry(path, piece.along, piece.up, wallSize.thickness * piece.depth);

  return (
    <mesh castShadow={piece.tone === "solid"} geometry={geometry} name={piece.part}>
      <WallMaterial part={piece.part} tone={piece.tone} />
    </mesh>
  );
}

type WallBodyProps = {
  view: WallView;
};

/**
 * One wall following its path, curved or straight, with its fittings cut in.
 * Walls cast shadows but, like the cottage, do not receive them, which would
 * stripe their faces. Memoised, so walls a gesture leaves alone are not redrawn.
 */
export const WallBody = memo(function WallBody({ view }: WallBodyProps) {
  return (
    <group name={`wall ${view.id}`}>
      {wallPieces(view).map((piece) => (
        <WallPieceMesh key={piece.key} path={view.path} piece={piece} />
      ))}
    </group>
  );
});
