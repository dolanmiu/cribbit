import type { BuildAction } from "../plan/buildPlanReducer";
import { runSegments } from "../walls/wallRun";
import type { BuildModeState } from "./buildModeState";
import { buildTools } from "./buildTools";

/**
 * What the active tool would do if the visitor let go right now. The preview and
 * the commit both read this, so what is shown is exactly what gets built.
 */
export function pendingAction({ tool, cursor, plan }: BuildModeState): BuildAction | null {
  const spec = buildTools[tool];

  switch (cursor.kind) {
    case "run": {
      const run = runSegments(cursor.start, cursor.end);

      return run.length > 0 && spec.onRun !== null ? spec.onRun(plan, run) : null;
    }
    case "wall":
      return spec.onWall === null ? null : spec.onWall(plan, cursor.key);
    case "idle":
    case "corner":
      return null;
  }
}
