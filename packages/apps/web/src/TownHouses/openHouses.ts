/**
 * Which houses are opened up to look in. It's kept outside React and asked
 * every frame, since houses slide open and shut while nothing else about the
 * meadow is drawn again.
 */
export type OpenHouses = {
  readonly isOpen: (id: string) => boolean;
  /**
   * Whether the back walls of an open house stand to the top of it, with what's
   * left of its floors upstairs. With every house open they'd hide the rooms of
   * the houses behind.
   */
  readonly isUpstairsShown: () => boolean;
  /** Opens these houses and shuts the rest; `"all"` opens every one. */
  readonly open: (houses: ReadonlySet<string> | "all") => void;
};

export const createOpenHouses = (): OpenHouses => {
  let opened: ReadonlySet<string> | "all" = new Set();

  return {
    isOpen: (id) => opened === "all" || opened.has(id),
    isUpstairsShown: () => opened !== "all",
    open: (houses) => {
      opened = houses;
    },
  };
};
