import { spawn } from "node:child_process";
import type { Socket } from "node:net";

/**
 * What the keeper runs, in a Node process of its own. The terminal tells it,
 * on its stdin, each process group it starts (`+<pid>`) and each that has
 * gone (`-<pid>`). Once that stdin closes, which happens when the terminal
 * ends however it ends (even killed outright, out of memory, or crashed in
 * a way no `exit` handler sees), it asks every group still listed to finish,
 * and after the grace it's given ends what's left.
 *
 * It's plain JavaScript in a string, handed to `node -e`, rather than a
 * function's own source: whatever compiles the terminal (tsx, Vite) may add
 * helpers to a function that wouldn't exist in the keeper's process.
 */
const keeperSource = `
const { spawnSync } = require("node:child_process");
const graceMs = Number(process.argv[1]);
const groups = new Set();
const signal = (pid, how) => {
  if (process.platform === "win32") {
    const force = how === "end" ? ["/F"] : [];
    spawnSync("taskkill", ["/PID", String(pid), "/T", ...force], { stdio: "ignore", windowsHide: true });
    return;
  }
  try {
    process.kill(-pid, how === "finish" ? "SIGTERM" : "SIGKILL");
  } catch {}
};
let partial = "";
process.on("SIGINT", () => {});
process.on("SIGHUP", () => {});
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  const lines = (partial + chunk).split("\\n");
  partial = lines.pop();
  for (const line of lines) {
    const pid = Number(line.slice(1));
    if (line.startsWith("+")) groups.add(pid); else groups.delete(pid);
  }
});
process.stdin.on("end", () => {
  for (const pid of groups) signal(pid, "finish");
  setTimeout(() => {
    for (const pid of groups) signal(pid, "end");
    process.exit(0);
  }, groups.size > 0 ? graceMs : 0);
});
`;

/** Tells the keeper of a process group the terminal started (`+`) or saw go (`-`). */
export type TellKeeper = (line: `${"+" | "-"}${number}`) => void;

/**
 * Starts a keeper for the agents the terminal starts: its own process, in a
 * session of its own, that ends their process groups if the terminal goes
 * without ending them. The terminal ends them itself when it can, but a
 * terminal killed outright runs none of its own code, and its agents lead
 * groups of their own, so nothing else would end them. An agent usually
 * exits once its stdin closes, but what it started, such as a dev server,
 * lives on in the checkout, and the next runner to take the critter over
 * would start work beside it.
 *
 * Telling it of each group, rather than keeping their ids in a file for the
 * next terminal to find, ends them at once, even once the agent leading the
 * group has gone, and never ends a group whose id something else has since
 * been given.
 */
export const startKeeper = (graceMs: number): TellKeeper => {
  let keeper: ReturnType<typeof spawn> | null = spawn(
    process.execPath,
    ["-e", keeperSource, String(graceMs)],
    // A session of its own, so the terminal's Ctrl+C and hang-up don't reach it.
    { stdio: ["pipe", "ignore", "ignore"], detached: true, windowsHide: true },
  );

  keeper.on("error", () => (keeper = null));
  keeper.on("exit", () => (keeper = null));
  keeper.stdin?.on("error", () => {});
  // The terminal ends with `process.exit`, so the keeper never holds it open.
  keeper.unref();
  (keeper.stdin as Socket | null)?.unref();

  return (line) => {
    keeper?.stdin?.write(`${line}\n`);
  };
};
