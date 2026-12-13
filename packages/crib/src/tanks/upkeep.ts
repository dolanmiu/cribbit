import type { Habitat } from "../furniture/catalogue";

/**
 * What someone does to keep a tank: tends the life in it, feeding an
 * aquarium's fish or misting a terrarium's plants, or cleans it.
 */
export type TankCare = "tend" | "clean";

/** The order a tank's cares are shown and offered in. */
export const tankCares: readonly TankCare[] = ["tend", "clean"];

/** A tank's upkeep as stored: the meadow minutes it was last tended and cleaned. */
export type StoredTank = {
  readonly furnitureId: string;
  readonly tendedAt: number;
  readonly cleanedAt: number;
};

/** A meadow day, in minutes. */
const day = 24 * 60;

/**
 * How many meadow minutes each care lasts in each habitat, from just done to
 * long neglected. Fish want feeding every few days and their water cleaning
 * every week or so; a terrarium keeps its damp longer, and its glass longer
 * still.
 */
export const tankCareLasts: Readonly<Record<Habitat, Readonly<Record<TankCare, number>>>> = {
  aquarium: { tend: 3 * day, clean: 7 * day },
  terrarium: { tend: 4 * day, clean: 10 * day },
};

/** How well kept a tank is: each care's level, from 100 just done to 0 long neglected. */
export type TankLevels = Readonly<Record<TankCare, number>>;

/**
 * How well kept `tank` is at `minute`, in its `habitat`: each care falls
 * steadily from when it was last done, so every player works out the same
 * levels from the same minutes with nothing written as they fall. A tank
 * with no upkeep stored yet counts as freshly set up.
 */
export const tankLevelsAt = (
  habitat: Habitat,
  tank: StoredTank | null,
  minute: number,
): TankLevels => {
  const levelSince = (care: TankCare, at: number): number => {
    const since = Math.max(0, minute - at);

    return Math.max(0, 100 - (since / tankCareLasts[habitat][care]) * 100);
  };

  return tank === null
    ? { tend: 100, clean: 100 }
    : { tend: levelSince("tend", tank.tendedAt), clean: levelSince("clean", tank.cleanedAt) };
};

/** How a care stands, broadly: well kept, wanting doing soon, or neglected. */
export type TankBand = "fine" | "fading" | "neglected";

/** The band a care's `level` is in. */
export const tankBandOf = (level: number): TankBand => {
  return level >= 60 ? "fine" : level >= 25 ? "fading" : "neglected";
};

/** How many meadow minutes fish nibble at their flakes, or droplets stay on a terrarium's leaves. */
export const tendingShowsFor = 15;

/** Whether `tank` was tended in the last few minutes before `minute`, so it still shows. */
export const justTended = (tank: StoredTank | null, minute: number): boolean => {
  return tank !== null && minute >= tank.tendedAt && minute - tank.tendedAt < tendingShowsFor;
};

/** What a care is called, the button that does it, and how it stands in each band, in the HUD's words. */
export type TankCareWords = {
  readonly label: string;
  readonly action: string;
  readonly bands: Readonly<Record<TankBand, string>>;
};

/** How each care in each habitat is put, so the card and anyone else word it alike. */
export const tankCareWords: Readonly<Record<Habitat, Readonly<Record<TankCare, TankCareWords>>>> = {
  aquarium: {
    tend: {
      label: "Fed",
      action: "Feed the fish",
      bands: { fine: "Full", fading: "Peckish", neglected: "Hungry" },
    },
    clean: {
      label: "Water",
      action: "Clean the tank",
      bands: { fine: "Sparkling", fading: "Cloudy", neglected: "Murky" },
    },
  },
  terrarium: {
    tend: {
      label: "Damp",
      action: "Mist the plants",
      bands: { fine: "Dewy", fading: "Drying out", neglected: "Parched" },
    },
    clean: {
      label: "Glass",
      action: "Wipe the glass",
      bands: { fine: "Spotless", fading: "Smudged", neglected: "Grimy" },
    },
  },
};

/** The upkeep stored for the tank `furnitureId` among `tanks`, or `null` for none yet. */
export const tankOf = (tanks: readonly StoredTank[], furnitureId: string): StoredTank | null => {
  return tanks.find((tank) => tank.furnitureId === furnitureId) ?? null;
};
