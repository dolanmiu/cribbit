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
  /**
   * The floor a house has got to, between two while the upper one is still
   * coming out, or `null` if it hasn't been opened yet. It follows on behind
   * what's being looked at, as houses open and shut a little at a time.
   */
  readonly levelOf: (id: string) => number | null;
  /** Says a house has got as far as this, which whatever draws it does as it goes. */
  readonly reached: (id: string, level: number) => void;
  /** Opens these houses as they say, and shuts the rest. */
  readonly open: (houses: ReadonlyMap<string, Opening>) => void;
  /** Opens every house at one storey. One that isn't so tall stays shut under its roof. */
  readonly openAll: (storey: number) => void;
};

export const createOpenHouses = (): OpenHouses => {
  let openingOf: OpenHouses["openingOf"] = () => null;
  const levels = new Map<string, number>();

  return {
    openingOf: (id) => openingOf(id),
    levelOf: (id) => levels.get(id) ?? null,
    reached: (id, level) => void levels.set(id, level),
    open: (houses) => {
      openingOf = (id) => houses.get(id) ?? null;
    },
    openAll: (storey) => {
      const opening: Opening = { floor: storey, capped: true };

      openingOf = () => opening;
    },
  };
};
