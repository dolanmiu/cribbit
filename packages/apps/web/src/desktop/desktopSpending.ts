import { invoke } from "@tauri-apps/api/core";

import { ledgerIn, type SpendLedger } from "@punktown/crib/spending";

/**
 * This computer's record of what its agents cost, kept by the Rust side in
 * the folder every terminal on the computer writes to as well, so one bill
 * covers them all.
 */
export const desktopSpending = (call: typeof invoke = invoke): SpendLedger =>
  ledgerIn({
    append: (month, line) => call("add_spending", { month, line }),
    read: (month) => call<string | null>("read_spending", { month }),
  });
