import { type CritterSpecies, critterSpecies, limits } from "@punktown/models";

/**
 * The critter that lives in a checkout on one computer. Its agent can only
 * work in that folder on that computer, so its home names the two together
 * and nothing else can run it.
 */
export type CheckoutCritter = {
  /** The critter's home, and its id: says nothing about the machine or the path. */
  readonly home: string;
  readonly name: string;
  readonly species: CritterSpecies;
};

/** How much of the digest a home keeps, in hex digits. */
const homeLength = 32;

/** The last folder in `path`, on any system's separators. */
const folderName = (path: string): string => {
  return path.split(/[/\\]/).filter(Boolean).at(-1) ?? "";
};

/**
 * The critter of the checkout at `path` (its top folder) on the computer
 * `machine`. The terminal and the desktop app both work it out this way, from
 * the same machine id, so whichever runs a checkout finds the same critter.
 * It is named after the checkout's folder and given a species by its home, so
 * it keeps the same one.
 */
export const checkoutCritter = async (machine: string, path: string): Promise<CheckoutCritter> => {
  const bytes = new TextEncoder().encode(`${machine}\0${path}`);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");

  return {
    home: hex.slice(0, homeLength),
    name: folderName(path).slice(0, limits.name) || "Critter",
    species: critterSpecies[digest[0] % critterSpecies.length],
  };
};
