/**
 * Which houses are opened up to look in. It's kept outside React and asked
 * every frame, since houses slide open and shut while nothing else about the
 * meadow is drawn again.
 */
export type OpenHouses = {
  readonly isOpen: (id: string) => boolean;
  /** Opens these houses and shuts the rest; `"all"` opens every one. */
  readonly open: (houses: ReadonlySet<string> | "all") => void;
};

export const createOpenHouses = (): OpenHouses => {
  let opened: ReadonlySet<string> | "all" = new Set();

  return {
    isOpen: (id) => opened === "all" || opened.has(id),
    open: (houses) => {
      opened = houses;
    },
  };
};
