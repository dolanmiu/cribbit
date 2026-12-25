/** Which floor of a house is being looked at, and how much is left of what's over it. */
export type Opening = {
  /** The storey it's opened at: all there, with whatever's below it still shut. */
  readonly floor: number;
  /**
   * Whether its walls stop at that storey's ceiling, or stand on to the top of
   * the house with what's left of the floors above on them. With every house
   * open they'd hide the rooms of the houses behind.
   */
  readonly capped: boolean;
};

/**
 * Which houses are opened up to look in, and at which floor. It's kept outside
 * React and asked every frame, since houses slide open and shut while nothing
 * else about the meadow is drawn again.
 */
export type OpenHouses = {
  /** What's being looked at in a house, or `null` while it's shut. */
  readonly openingOf: (id: string) => Opening | null;
  /** Opens these houses as they say, and shuts the rest. */
  readonly open: (houses: ReadonlyMap<string, Opening>) => void;
  /** Opens every house at one storey. One that isn't so tall stays shut under its roof. */
  readonly openAll: (storey: number) => void;
};

export const createOpenHouses = (): OpenHouses => {
  let openingOf: OpenHouses["openingOf"] = () => null;

  return {
    openingOf: (id) => openingOf(id),
    open: (houses) => {
      openingOf = (id) => houses.get(id) ?? null;
    },
    openAll: (storey) => {
      const opening: Opening = { floor: storey, capped: true };

      openingOf = () => opening;
    },
  };
};
