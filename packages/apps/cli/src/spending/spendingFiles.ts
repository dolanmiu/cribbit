import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import type { LedgerFiles } from "@punktown/crib/spending";

/** Where this computer's runners write down what their agents cost, a file to a month. */
export const spendingFolder = (configDir: string): string => join(configDir, "spending");

/**
 * Keeps the spending ledger in `folder`, beside the terminal's other files,
 * which the desktop app writes to as well. A line is added to the end of the
 * month's file in one write, so runners working at once never overwrite each
 * other's, and only its owner can read it.
 */
export const spendingFiles = (folder: string): LedgerFiles => {
  const fileOf = (month: string): string => join(folder, `${month}.jsonl`);

  return {
    append: async (month, line) => {
      await mkdir(folder, { recursive: true, mode: 0o700 });
      await appendFile(fileOf(month), `${line}\n`, { mode: 0o600 });
    },
    read: async (month) => {
      try {
        return await readFile(fileOf(month), "utf8");
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          return null;
        }

        throw error;
      }
    },
  };
};
