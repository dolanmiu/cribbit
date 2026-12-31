import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { type CheckoutCritter, checkoutCritter } from "@punktown/crib";

/**
 * The checkout the terminal is in, and the critter that lives there. Its
 * agent can only work in this folder on this computer, so the critter's home
 * names the two together and nothing else can run it.
 */
export type Checkout = CheckoutCritter & {
  /** The checkout's top folder, shown to the person but never stored. */
  readonly path: string;
};

/**
 * This computer's id, made once and kept in `configDir`. A hostname can be
 * shared or changed, and the same folder path exists on many computers, so
 * the id is what keeps two people's checkouts of one project apart. The
 * desktop app reads the same file, so either finds a checkout's one critter.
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
 * a checkout finds the same critter (`checkoutCritter`).
 */
export const findCheckout = async (cwd: string, machine: string): Promise<Checkout> => {
  const path = checkoutRoot(await realpath(cwd));

  return { path, ...(await checkoutCritter(machine, path)) };
};
