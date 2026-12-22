import { type PatternName, patternPatches } from "./patterns";

type PatternMaterialProps = {
  readonly color: string;
  readonly pattern: PatternName;
};

/**
 * The meadow's cel shading laid in a pattern: brick, stone, boards or grass,
 * each piece of it a shade of its own. It's worked out in the shader rather
 * than painted on a texture, so it stays sharp at any size and a wall of any
 * length or curve has whole bricks.
 */
export const PatternMaterial = ({ color, pattern }: PatternMaterialProps) => {
  const { compile, key } = patternPatches[pattern];

  return <meshToonMaterial color={color} customProgramCacheKey={key} onBeforeCompile={compile} />;
};
