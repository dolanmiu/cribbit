import { invoke } from "@tauri-apps/api/core";
import type { Firestore } from "firebase/firestore";

import type { ThisComputer } from "../checkouts/thisComputer";
import { desktopKeys } from "./desktopKeys";
import { desktopMachine } from "./desktopMachine";
import { desktopPlugins } from "./desktopPlugins";
import { desktopSpending } from "./desktopSpending";
import { desktopTurns } from "./desktopTurns";

/**
 * The computer the desktop app runs on, reached through its Rust side. The
 * agent's half (ACP and everything it pulls in) and the crib's tools (MCP)
 * load only when a checkout first needs them, so a browser tab never
 * downloads them. The tools read and write the crib in `db`, as the window
 * does.
 */
export const createDesktopComputer = (db: Firestore): ThisComputer => {
  return {
    machineId: () => invoke<string>("this_machine"),
    chooseCheckout: () => invoke<string | null>("choose_checkout"),
    runAgent: async (launch, task) => {
      const { runAgentProcess } = await import("./agentProcess");

      return runAgentProcess(launch, task);
    },
    hostCribTools: async (who, errands, readSources) => {
      const [{ hostTools }, { cribToolsOn }] = await Promise.all([
        import("./cribToolsHost"),
        import("@punktown/crib/tools"),
      ]);

      return hostTools("punktown", cribToolsOn(db, who, errands, readSources));
    },
    machine: desktopMachine,
    ...desktopPlugins(),
    worktreesFolder: (home) => invoke<string>("worktrees_folder", { home }),
    chatFolder: () => invoke<string>("chat_folder"),
    turns: desktopTurns(),
    keys: desktopKeys(),
    spending: desktopSpending(),
    agentsAtOnce: () => invoke<number | null>("agents_at_once"),
    setAgentsAtOnce: (atOnce) => invoke("set_agents_at_once", { atOnce }),
  };
};
