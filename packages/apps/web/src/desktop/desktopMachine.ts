import { Channel, invoke } from "@tauri-apps/api/core";

import type { Gh, Git, Machine, Ran } from "@punktown/crib/agents";

import type { AgentEvent } from "./agentProcess";

/** Why `run_gh` gave nothing back, as `GhFailure` in Rust. */
type GhFailure = { readonly missing: boolean; readonly said: string };

const isGhFailure = (value: unknown): value is GhFailure =>
  typeof value === "object" && value !== null && "missing" in value && "said" in value;

const messageOf = (error: unknown): string => {
  return error instanceof Error ? error.message : String(error);
};

const git: Git = (cwd, args, env) => invoke<string>("run_git", { cwd, args, env });

/**
 * `gh`, failing as Node's would, so a report tells one that isn't installed
 * (`code` `ENOENT`) from what `gh` itself said went wrong (`stderr`).
 */
const gh: Gh = (cwd, args) =>
  invoke<string>("run_gh", { cwd, args: [...args] }).catch((failure: unknown) => {
    const { missing, said } = isGhFailure(failure)
      ? failure
      : { missing: false, said: messageOf(failure) };

    throw Object.assign(new Error(said), missing ? { code: "ENOENT" } : { stderr: said });
  });

/**
 * The shell a setup command runs through, with what it says on stderr folded
 * into what it prints and nothing to read, since nobody is there to answer.
 */
const shellFor = (command: string): readonly string[] =>
  navigator.userAgent.includes("Windows")
    ? ["cmd.exe", "/d", "/s", "/c", `(${command}) 2>&1 <NUL`]
    : ["/bin/sh", "-c", `exec 2>&1 </dev/null\n${command}`];

/**
 * Runs a setup command as the desktop app runs an agent (`start_agent`), so
 * it leads a process group of its own, in the person's login environment,
 * and the keeper ends it if the app goes first. Once it exits, or runs out
 * of time, its group is stopped, ending whatever it left running.
 */
const run: Machine["run"] = async (command, cwd, { limitMs, keep }) => {
  let output = "";
  let exited: (code: number | null) => void = () => {};
  const exit = new Promise<number | null>((resolve) => (exited = resolve));
  const events = new Channel<AgentEvent>((event) => {
    if (event.kind === "exit") {
      exited(event.code);
      return;
    }

    output = `${output}${event.line}\n`.slice(-keep);
  });
  let started: number;

  try {
    started = await invoke<number>("start_agent", {
      launch: shellFor(command),
      cwd,
      onEvent: events,
    });
  } catch (error) {
    return { ended: "couldNotStart", why: messageOf(error) };
  }

  let timer = 0;
  const outOfTime = new Promise<"timedOut">((resolve) => {
    timer = window.setTimeout(() => resolve("timedOut"), limitMs);
  });
  const ended = await Promise.race([exit, outOfTime]);

  window.clearTimeout(timer);
  // One that has gone already is no longer known, which is no matter.
  await invoke("stop_agent", { agent: started }).catch(() => {});

  return ended === "timedOut"
    ? ({ ended: "timedOut", output } satisfies Ran)
    : ({ ended: "exited", code: ended, output } satisfies Ran);
};

/**
 * The computer the desktop app runs on, as keeping worktrees reaches it:
 * git, `gh`, files and setup commands, each through the app's Rust side,
 * since a web view can do none of them.
 */
export const desktopMachine: Machine = {
  git,
  gh,
  exists: (path) => invoke<boolean>("path_exists", { path }),
  readText: (path) => invoke<string | null>("read_text", { path }),
  copy: (from, to) => invoke("copy_path", { from, to }),
  unchanged: (copy, original) => invoke<boolean>("same_file", { copy, original }),
  remove: (path) => invoke("remove_file", { path }),
  run,
};
