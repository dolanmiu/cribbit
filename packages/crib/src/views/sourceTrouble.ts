import type { ViewTrouble } from "@punktown/models";

import type { SourceAnswers } from "./readView";
import type { ViewSpec } from "./viewSpec";

/**
 * Why a view's sources couldn't be read, and whether an agent should mend it:
 * a tool that's gone stays gone, while a service that's down comes back.
 */
export class SourceTrouble extends Error {
  constructor(
    readonly trouble: ViewTrouble,
    message: string,
  ) {
    super(message);
    this.name = "SourceTrouble";
  }
}

/**
 * Calls the tools a view's sources name, giving each one's answer. With
 * `older`, it asks for that page of a chat instead of the newest. It fails
 * with a `SourceTrouble`.
 */
export type ReadSources = (spec: ViewSpec, older?: string) => Promise<SourceAnswers>;
