import { invoke } from "@tauri-apps/api/core";

import type { ThisComputer } from "../checkouts/thisComputer";

/**
 * The computer the desktop app runs on, reached through its Rust side. The
 * agent's half (ACP and everything it pulls in) loads only when a task first
 * needs it, so a browser tab never downloads it.
 */
export const createDesktopComputer = (): ThisComputer => {
  return {
    machineId: () => invoke<string>("this_machine"),
    chooseCheckout: () => invoke<string | null>("choose_checkout"),
    runAgent: async (launch, task) => {
      const { runAgentProcess } = await import("./agentProcess");

      return runAgentProcess(launch, task);
    },
  };
};
