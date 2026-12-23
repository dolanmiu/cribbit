import type { Household } from "./critter";

/**
 * Synthetic residents that let the POC show every status, and needs on the move,
 * before any real agent reaches the web app. The HUD labels them as sample data.
 * Their needs start where something happens within the first minute or so: Clover
 * is about to get lonely waiting on you, and Bramble is already off for a snack.
 */
export const sampleCritters: Household = [
  {
    id: "pip",
    name: "Pip",
    status: "working",
    species: "frog",
    task: "Tidying up the README",
    breaks: "anytime",
    activity: null,
    errand: null,
    quietSinceMs: null,
    meal: null,
    order: null,
    doing: null,
    needs: {
      tending: null,
      levels: { hunger: 64, energy: 41, fun: 72, social: 58, hygiene: 80, comfort: 66 },
    },
  },
  {
    id: "clover",
    name: "Clover",
    status: "blocked",
    species: "rabbit",
    task: "Waiting on your review",
    breaks: "anytime",
    activity: null,
    errand: null,
    quietSinceMs: null,
    meal: null,
    order: null,
    doing: null,
    needs: {
      tending: null,
      levels: { hunger: 77, energy: 69, fun: 46, social: 33, hygiene: 88, comfort: 61 },
    },
  },
  {
    id: "bramble",
    name: "Bramble",
    status: "complete",
    species: "bear",
    task: "Finished the test sweep",
    breaks: "anytime",
    activity: null,
    errand: null,
    quietSinceMs: null,
    meal: null,
    order: null,
    doing: null,
    needs: {
      tending: "hunger",
      levels: { hunger: 27, energy: 84, fun: 79, social: 70, hygiene: 52, comfort: 90 },
    },
  },
];
