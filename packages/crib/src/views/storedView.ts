import type { ViewDocument, ViewReadingDocument, ViewTrouble } from "@punktown/models";

/** A view as the crib holds it: its recipe still text, which `specFrom` reads. */
export type StoredView = Omit<ViewDocument, "builtAt"> & {
  readonly furnitureId: string;
  readonly builtAtMs: number;
};

/** A view as its critter's agent builds it. */
export type NewView = Omit<StoredView, "builtAtMs" | "builtBy">;

/** The last good reading of a view, and how the latest try went. */
export type StoredViewReading = Pick<ViewReadingDocument, "blocks" | "problem"> & {
  readonly trouble: ViewTrouble | null;
  readonly readAtMs: number;
  readonly triedAtMs: number;
  readonly mendAskedAtMs: number | null;
};

/**
 * The hook a view fills in on its piece, if it does. It's read from the
 * recipe as it stands, without checking the rest, so whatever only takes a
 * view down needn't load what checks one.
 */
export const glanceHookOf = (recipe: string): string | null => {
  try {
    const { glance } = JSON.parse(recipe) as { readonly glance?: { readonly hook?: unknown } };

    return typeof glance?.hook === "string" ? glance.hook : null;
  } catch {
    return null;
  }
};

/** Something someone asked of a view: an older page of its chat, or to be read again now. */
export type StoredViewAsk = {
  readonly id: string;
  readonly furnitureId: string;
  readonly critterId: string;
  readonly older: string | null;
  readonly answer: string | null;
  readonly problem: string | null;
  readonly over: boolean;
  readonly askedAtMs: number;
};
