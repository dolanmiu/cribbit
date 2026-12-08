import { spawn } from "node:child_process";

/**
 * How each platform opens a web address in the default browser. Windows goes
 * through `rundll32` rather than `start`, because `cmd` would read the `&` in
 * the address as the end of the command.
 */
const openers: Readonly<Partial<Record<NodeJS.Platform, readonly string[]>>> = {
  darwin: ["open"],
  win32: ["rundll32", "url.dll,FileProtocolHandler"],
};

/**
 * Opens `url` in the person's browser. It never fails: the terminal shows the
 * address too, for a computer with no browser to open or one that won't.
 */
export const openInBrowser = (url: string, platform: NodeJS.Platform = process.platform): void => {
  const [command, ...args] = openers[platform] ?? ["xdg-open"];

  try {
    const child = spawn(command, [...args, url], { detached: true, stdio: "ignore" });

    child.on("error", () => {});
    child.unref();
  } catch {
    // The address is on screen to open by hand.
  }
};
