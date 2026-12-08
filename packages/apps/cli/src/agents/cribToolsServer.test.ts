// @vitest-environment node
import { describe, expect, it } from "vitest";

import { cribToolsServer, type SelfLaunch } from "./cribToolsServer";

const crib = { cribId: "c1", critterId: "pip", configDir: "/home/sam/.config/cribbit" };

describe("cribToolsServer", () => {
  it("has the agent start this same terminal app as `cribbit mcp` for its critter", () => {
    const published: SelfLaunch = {
      execPath: "/usr/bin/node",
      execArgv: [],
      script: "/usr/lib/node_modules/cribbit/dist/Cli.js",
      resolve: (specifier) => specifier,
    };

    expect(cribToolsServer(crib, published, { HOME: "/home/sam", PATH: "/usr/bin" })).toEqual({
      name: "cribbit",
      command: "/usr/bin/node",
      args: [
        "/usr/lib/node_modules/cribbit/dist/Cli.js",
        "mcp",
        "--crib",
        "c1",
        "--critter",
        "pip",
      ],
      env: [{ name: "CRIBBIT_CONFIG_DIR", value: "/home/sam/.config/cribbit" }],
    });
  });

  it("repeats a development run from wherever the agent starts it", () => {
    const development: SelfLaunch = {
      execPath: "/usr/bin/node",
      execArgv: ["--env-file-if-exists=../web/.env.local", "--import", "tsx"],
      script: "/repo/packages/apps/cli/src/Cli.tsx",
      resolve: (specifier) => `file:///repo/node_modules/${specifier}/dist/loader.mjs`,
    };
    const server = cribToolsServer(crib, development, {
      CRIBBIT_CONFIG_DIR: "/tmp/scratch",
      CRIBBIT_WEB_URL: "http://127.0.0.1:5180",
      VITE_FIREBASE_EMULATORS: "true",
      VITE_FIREBASE_PROJECT_ID: "cribbit-app",
      OPENAI_API_KEY: "sk-not-passed",
    });

    expect(server.args.slice(0, 3)).toEqual([
      "--import",
      "file:///repo/node_modules/tsx/dist/loader.mjs",
      "/repo/packages/apps/cli/src/Cli.tsx",
    ]);
    expect(server.env).toEqual([
      { name: "CRIBBIT_CONFIG_DIR", value: "/home/sam/.config/cribbit" },
      { name: "CRIBBIT_WEB_URL", value: "http://127.0.0.1:5180" },
      { name: "VITE_FIREBASE_EMULATORS", value: "true" },
      { name: "VITE_FIREBASE_PROJECT_ID", value: "cribbit-app" },
    ]);
  });
});
