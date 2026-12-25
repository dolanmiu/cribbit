/**
 * An ACP agent with a fixed plan, so end-to-end runs drive the real terminal
 * with a real agent process, but no AI and no API key. What it does depends
 * on the task it's given:
 *
 * - **"Fix the clock"** asks to run a command. Allowed, it starts a program
 *   in the background, as an agent starting a dev server does, appends to
 *   `clock.txt`, commits it, and says it's done. Refused, it says so.
 * - **A task about a view** builds it from the plugin Post, with the crib's
 *   own tools, and says what they said.
 * - **A manager's job, a part of one, or the offer of one** goes as
 *   `workInTeam` says.
 * - **Anything else** starts a program in the background and says it's
 *   waiting, then works until it's stopped. A
 *   message someone sends it is its next prompt, which it answers with what
 *   it heard, and finishes.
 *
 * It leaves a trail in the folder `E2E_TRAIL` names, an empty file for each
 * thing that happened, so the test can follow along: `agent-<pid>` as it
 * starts, `picked-up-<pid>` when it carries on an earlier conversation, `program-<pid>` for each program it starts, and `waiting-<pid>`
 * once it's waiting to be stopped or told something.
 */
import {
  agent,
  type AgentContext,
  type McpServer,
  methods,
  ndJsonStream,
  PROTOCOL_VERSION,
} from "@agentclientprotocol/sdk";
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { Readable, Writable } from "node:stream";

import { buildView, isAboutView } from "./buildView.ts";
import { workInTeam } from "./runTeam.ts";

/** Where each session works, from `session/new`. */
const folders = new Map<string, string>();

/** The tools each session was given, from the same. */
const toolsOf = new Map<string, readonly McpServer[]>();

/** Ends the turn under way as cancelled, once the client asks. */
let onCancel = (): void => {};

const say = (client: AgentContext, sessionId: string, text: string) =>
  client.notify(methods.client.session.update, {
    sessionId,
    update: { sessionUpdate: "agent_message_chunk", content: { type: "text", text } },
  });

/** Marks something that happened on the test's trail. */
const mark = (name: string): void => writeFileSync(join(process.env.E2E_TRAIL ?? ".", name), "");

/** Starts a program that runs until it's stopped, as a dev server does, and marks it. */
const startInBackground = (): void => {
  const program = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], {
    stdio: "ignore",
  });

  mark(`program-${program.pid}`);
};

const fixTheClock = async (client: AgentContext, sessionId: string, cwd: string) => {
  await say(client, sessionId, "Looking at the clock. ");

  const { outcome } = await client.request(methods.client.session.requestPermission, {
    sessionId,
    toolCall: {
      toolCallId: "test-the-clock",
      title: "Run the clock's tests",
      kind: "execute",
      rawInput: { command: "node clock.test.js" },
    },
    options: [
      { optionId: "yes", name: "Allow", kind: "allow_once" },
      { optionId: "always", name: "Always allow", kind: "allow_always" },
      { optionId: "no", name: "Reject", kind: "reject_once" },
    ],
  });

  if (outcome.outcome !== "selected" || outcome.optionId === "no") {
    await say(client, sessionId, "I wasn't allowed to, so I left the clock alone.");
    return;
  }

  startInBackground();
  // Says where, so crewmates' commits differ even when made in the same second.
  appendFileSync(join(cwd, "clock.txt"), `fixed in ${basename(cwd)}\n`);
  execFileSync(
    "git",
    [
      "-c",
      "user.name=Scripted",
      "-c",
      "user.email=scripted@example.com",
      "commit",
      "-qam",
      "Fix the clock",
    ],
    { cwd },
  );
  await say(client, sessionId, "Fixed the clock.");
};

const app = agent({ name: "scripted" })
  .onRequest(methods.agent.initialize, () => ({
    protocolVersion: PROTOCOL_VERSION,
    authMethods: [],
    agentCapabilities: { loadSession: true },
  }))
  .onRequest(methods.agent.session.new, ({ params }) => {
    const sessionId = `session-${process.pid}-${folders.size + 1}`;

    folders.set(sessionId, params.cwd);
    toolsOf.set(sessionId, params.mcpServers);
    return { sessionId };
  })
  .onRequest(methods.agent.session.load, ({ params }) => {
    folders.set(params.sessionId, params.cwd);
    toolsOf.set(params.sessionId, params.mcpServers);
    mark(`picked-up-${process.pid}`);
    return {};
  })
  .onNotification(methods.agent.session.cancel, () => onCancel())
  .onRequest(methods.agent.session.prompt, async ({ client, params }) => {
    const { sessionId } = params;
    const prompt = params.prompt.map((block) => (block.type === "text" ? block.text : "")).join("");
    const told = /watching you work, says:\n\n([\s\S]*?)\n\nTake that into account/.exec(prompt);

    if (told !== null) {
      await say(client, sessionId, `Heard: ${told[1]}`);
      return { stopReason: "end_turn" as const };
    }

    if (prompt.includes("Fix the clock")) {
      await fixTheClock(client, sessionId, folders.get(sessionId) ?? ".");
      return { stopReason: "end_turn" as const };
    }

    if (isAboutView(prompt)) {
      await say(client, sessionId, await buildView(prompt, toolsOf.get(sessionId) ?? []));
      return { stopReason: "end_turn" as const };
    }

    const inTeam = await workInTeam(prompt, toolsOf.get(sessionId) ?? []);

    if (inTeam !== null) {
      await say(client, sessionId, inTeam);
      return { stopReason: "end_turn" as const };
    }

    startInBackground();
    await say(client, sessionId, "Waiting. ");
    await new Promise<void>((resolve) => {
      onCancel = resolve;
      mark(`waiting-${process.pid}`);
    });
    return { stopReason: "cancelled" as const };
  });

mark(`agent-${process.pid}`);

const connection = app.connect(
  ndJsonStream(
    Writable.toWeb(process.stdout) as WritableStream<Uint8Array>,
    Readable.toWeb(process.stdin) as ReadableStream<Uint8Array>,
  ),
);

await connection.closed;
