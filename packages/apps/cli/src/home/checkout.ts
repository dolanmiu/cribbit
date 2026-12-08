import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";

import { type CritterSpecies, critterSpecies, limits } from "@cribbit/models";

/**
 * The checkout the terminal is in, and the critter that lives there. Its
 * agent can only work in this folder on this computer, so the critter's home
 * names the two together and nothing else can run it.
 */
export type Checkout = {
  /** The checkout's top folder, shown to the person but never stored. */
  readonly path: string;
  /** The critter's home, and its id: says nothing about the machine or the path. */
  readonly home: string;
  readonly name: string;
  readonly species: CritterSpecies;
};

/**
 * This computer's id, made once and kept in `configDir`. A hostname can be
 * shared or changed, and the same folder path exists on many computers, so
 * the id is what keeps two people's checkouts of one project apart.
 */
export const machineId = async (configDir: string): Promise<string> => {
  const path = join(configDir, "machine-id");

  try {
    return (await readFile(path, "utf8")).trim();
  } catch {
    const id = randomUUID();

    await mkdir(configDir, { recursive: true, mode: 0o700 });
    await writeFile(path, id, { mode: 0o600, flag: "wx" }).catch(() => {});

    return (await readFile(path, "utf8")).trim();
  }
};

/** The top of the git checkout holding `folder`, or `folder` itself outside one. */
const checkoutRoot = (folder: string): string => {
  for (let at = folder; ; at = dirname(at)) {
    if (existsSync(join(at, ".git"))) {
      return at;
    }

    if (dirname(at) === at) {
      return folder;
    }
  }
};

/**
 * The checkout holding `cwd` on the computer `machine`. Running anywhere inside
 * a checkout finds the same critter, which is named after the checkout's folder
 * and given a species by its home, so it keeps the same one.
 */
export const findCheckout = async (cwd: string, machine: string): Promise<Checkout> => {
  const path = checkoutRoot(await realpath(cwd));
  const digest = createHash("sha256").update(`${machine}\0${path}`).digest();
  const name = basename(path).slice(0, limits.name) || "Critter";

  return {
    path,
    home: digest.toString("hex").slice(0, 32),
    name,
    species: critterSpecies[digest[0] % critterSpecies.length],
  };
};
